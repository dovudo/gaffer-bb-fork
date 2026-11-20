import { pinResolver, shownFailure, taskPinned } from "../engine/index.js";
import type { CoreTask } from "./engine-tasks.js";
import { pendingProposals } from "./proposal-rows.js";
import type { BoardPorts } from "./types.js";

// The tasks the board shows under Needs you whatever their stage (src/ui/lanes.ts groupByLane): a pending
// triage proposal, or an effect that threw (the same shownFailure a board row carries).
export const ownerWaiters = (
	ports: BoardPorts,
	cores: ReadonlyMap<string, CoreTask>,
): Set<string> => {
	const resolver = pinResolver(ports.store, ports.engine());
	const failed = [...cores].flatMap(([taskId, core]) => {
		const task = ports.store.getTaskById(taskId);

		return task &&
			shownFailure(taskPinned(ports.store, resolver, task, core), core)
			? [taskId]
			: [];
	});

	return new Set([...pendingProposals(ports).keys(), ...failed]);
};
