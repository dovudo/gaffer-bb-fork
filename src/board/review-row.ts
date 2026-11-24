import { readContract } from "../contract/index.js";
import { marksOf } from "../precheck/index.js";
import { KANBAN_SPEC, marksApplyIn, reviewActionsOf } from "../spec/index.js";
import type { Pinned } from "../versions/index.js";
import type { CoreTask } from "./engine-tasks.js";
import type { ReviewView } from "./schema-review-lane.js";
import type { BoardPorts } from "./types.js";

const contractOf = (ports: BoardPorts, taskId: string) => {
	try {
		return readContract(ports.store, taskId);
	} catch {
		return undefined;
	}
};

// The review of a task whose stage is a Review stage under its pin (ADR 0082); undefined for every other task.
// An unreadable pin reads as the built-in kanban spec, as the row's roles do.
export const reviewOf = (
	ports: BoardPorts,
	pinned: Pinned,
	core: CoreTask | undefined,
	stageId: string,
	blocking: number,
): ReviewView | undefined => {
	const spec = pinned.ok ? pinned.spec : KANBAN_SPEC;
	const actions = reviewActionsOf(spec, stageId);

	if (!actions) {
		return undefined;
	}

	if (actions.plan || !core) {
		return { ...actions, marks: null };
	}

	return {
		...actions,
		marks: marksOf({
			data: core.data,
			applies: marksApplyIn(spec),
			contract: contractOf(ports, core.data.taskId),
			blocking,
		}),
	};
};
