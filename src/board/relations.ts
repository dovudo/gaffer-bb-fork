import { detailOf, requireTaskByKey } from "./detail.js";
import type { BoardPorts } from "./types.js";

type Edge = { from: string; kind: "blocks" | "parent"; to: string };

// Whether `ancestorId` is `taskId` or one of its parents, grandparents and so on.
const isAncestor = (ports: BoardPorts, ancestorId: string, taskId: string) => {
	let current = ports.store.getTaskById(taskId);

	for (let depth = 0; current && depth < 100; depth += 1) {
		if (current.id === ancestorId) {
			return true;
		}

		current = current.parentTaskId
			? ports.store.getTaskById(current.parentTaskId)
			: undefined;
	}

	return false;
};

const relation = async (ports: BoardPorts, edge: Edge, add: boolean) => {
	const { store } = ports;
	const from = requireTaskByKey(ports, edge.from);
	const to = requireTaskByKey(ports, edge.to);

	if (edge.kind === "blocks") {
		if (!add) {
			store.removeEdge(from.id, to.id);
		} else if (store.wouldCycle(from.id, to.id)) {
			throw new Error(
				`Gaffer: ${from.key} blocks ${to.key} would make a dependency cycle`,
			);
		} else {
			store.addEdge(from.id, to.id);
		}
	} else if (!add) {
		if (to.parentTaskId === from.id) {
			store.updateTask(to.id, { parentTaskId: null });
		}
	} else if (isAncestor(ports, to.id, from.id)) {
		throw new Error(
			`Gaffer: ${from.key} cannot be the parent of ${to.key}: it would make a loop`,
		);
	} else {
		store.updateTask(to.id, { parentTaskId: from.id });
	}

	ports.changed();

	return detailOf(ports, requireTaskByKey(ports, edge.to));
};

// `from blocks to`: `to` waits for `from`. `from parent to`: `from` is the epic of `to`.
export const relationHandlers = (ports: BoardPorts) => ({
	relate: (edge: Edge) => relation(ports, edge, true),
	unrelate: (edge: Edge) => relation(ports, edge, false),
});
