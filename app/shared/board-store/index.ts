import { createApprover } from "../board-approve/index.js";
import { createDanger } from "../board-danger.js";
import { createBoardState } from "../board-state.js";
import type { BoardRpc, BoardStore } from "../types/index.js";
import { createAct } from "./act.js";
import { createCommands } from "./commands.js";
import { createMove } from "./move.js";
import { createRefresh } from "./refresh.js";
import { trackerRequirer } from "./require-tracker.js";
import { createVersioned } from "./versioned.js";

// Board state of one tracker as an external store: the rows from one fetch loop, and the
// optimistic local edits (move, approve, stop, recovery) that the server view replaces.
// A fetched view is dropped when a local action is pending or completed after the fetch
// started, so optimistic state is never overwritten by an older view.
export const createBoardStore = (
	rpc: BoardRpc,
	trackerId: string | null,
): BoardStore => {
	const state = createBoardState();
	const pending = { count: 0 };
	// Keys a person changed since the last view; their status change is not gaffer's.
	const humanKeys = new Set<string>();

	const requireTracker = trackerRequirer(trackerId);

	const refresh = createRefresh({ rpc, state, humanKeys, trackerId, pending });
	const { refetch } = refresh;

	const act = createAct(pending, refresh.loop, refetch);
	const versioned = createVersioned(state, act, humanKeys);
	const commands = createCommands({ rpc, act, versioned, requireTracker });
	const approver = createApprover(rpc, state, act, humanKeys);

	return {
		subscribe: state.subscribe,
		getSnapshot: state.current,
		refetch,
		changed() {
			if (pending.count === 0) {
				refetch();
			}
		},
		act,
		report: state.report,
		move: createMove(rpc, state, act, humanKeys),
		create: commands.create,
		approve: approver.approve,
		stop: commands.stop,
		dangerFor: (key) => createDanger(rpc, key, versioned),
		markHuman: (key) => {
			humanKeys.add(key);
		},
		dispose() {
			refresh.dispose();
			approver.dispose();
		},
	};
};
