import type { BoardRow } from "../../src/board/ui.js";
import { pruneApprovals } from "./approvals.js";
import { messageOf } from "./fetch-loop.js";
import type { BoardSnapshot } from "./types/index.js";

// The snapshot of one board and its listeners; every change goes through `update`.
export const createBoardState = () => {
	let snapshot: BoardSnapshot = {
		rows: null,
		error: null,
		approvals: {},
		highlighted: new Set(),
	};
	const listeners = new Set<() => void>();

	const update = (patch: Partial<BoardSnapshot>) => {
		snapshot = { ...snapshot, ...patch };

		for (const notify of [...listeners]) {
			notify();
		}
	};

	// The patch for new rows: a task that left review no longer needs its approval state.
	const rowsPatch = (rows: BoardRow[] | null): Partial<BoardSnapshot> =>
		rows === snapshot.rows || rows === null
			? {}
			: { rows, approvals: pruneApprovals(snapshot.approvals, rows) };

	return {
		current: () => snapshot,
		update,
		rowsPatch,
		subscribe: (listener: () => void) => {
			listeners.add(listener);

			return () => {
				listeners.delete(listener);
			};
		},
		setRows: (change: (rows: BoardRow[] | null) => BoardRow[] | null) => {
			const patch = rowsPatch(change(snapshot.rows));

			if (patch.rows !== undefined) {
				update(patch);
			}
		},
		report: (cause: unknown) => update({ error: messageOf(cause) }),
		rowOf: (key: string) => snapshot.rows?.find((row) => row.key === key),
	};
};

export type BoardState = ReturnType<typeof createBoardState>;
