import { useMemo } from "react";
import type { View } from "../../src/ui/index.js";
import {
	lockedKeys,
	useActivity,
	useBoard,
	useFilters,
	useLayout,
	withApprovals,
} from "../shared/index.js";

// The page's data: the board with approved cards waiting in Merging, the active spec's layout and its
// error, the activity feed (fetched only on that view and Focus) and the toolbar filters over the rows.
export const usePageData = (trackerId: string | null, view: View) => {
	const board = useBoard(trackerId);
	const layout = useLayout(trackerId);
	const rows = useMemo(
		() => withApprovals(board.rows, board.approvals),
		[board.rows, board.approvals],
	);
	const locked = useMemo(() => lockedKeys(board.approvals), [board.approvals]);
	const activity = useActivity(
		trackerId,
		view === "activity" || view === "focus",
	);
	const filters = useFilters(rows);

	return { board, layout, rows, locked, activity, filters };
};
