import type { BoardRow } from "../../../src/board/ui.js";
import { mergeRows, statusChanges } from "../../../src/ui/index.js";
import { HIGHLIGHT_MS } from "../approvals.js";
import type { BoardState } from "../board-state.js";
import { createFetchLoop } from "../fetch-loop.js";
import type { BoardRpc } from "../types/index.js";
import { trackerRequirer } from "./require-tracker.js";

interface RefreshOptions {
	rpc: BoardRpc;
	state: BoardState;
	humanKeys: Set<string>;
	trackerId: string | null;
	pending: { count: number };
}

// The fetch loop of one board: a fetched view merges into the rows and highlights the
// status changes that are gaffer's; it is dropped while a local action is pending.
export const createRefresh = (options: RefreshOptions) => {
	const { rpc, state, humanKeys, trackerId } = options;
	const requireTracker = trackerRequirer(trackerId);
	let highlightTimer: ReturnType<typeof setTimeout> | undefined;

	const apply = (next: BoardRow[]) => {
		const { rows } = state.current();
		const changed = statusChanges(rows, next, humanKeys);

		humanKeys.clear();

		const patch = { ...state.rowsPatch(mergeRows(rows, next)), error: null };

		if (changed.length === 0) {
			state.update(patch);

			return;
		}

		clearTimeout(highlightTimer);
		highlightTimer = setTimeout(
			() => state.update({ highlighted: new Set() }),
			HIGHLIGHT_MS,
		);
		state.update({ ...patch, highlighted: new Set(changed) });
	};

	const loop = createFetchLoop<BoardRow[]>({
		fetch: () => rpc.call("board", { trackerId: requireTracker() }),
		hold: () => options.pending.count > 0,
		apply,
		fail: (cause) => state.report(cause),
	});

	const refetch = () => {
		if (trackerId !== null) {
			loop.request();
		}
	};

	return { loop, refetch, dispose: () => clearTimeout(highlightTimer) };
};
