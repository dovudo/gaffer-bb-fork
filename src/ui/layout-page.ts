import { type BoardLayout, type BoardRow, DragRule } from "../board/ui.js";
import { newestFirst } from "./filter-rows.js";
import { EMPTY_LAYOUT, lockedLayout, shownLayout } from "./layout-group.js";
import type { StageGroup } from "./types-layout.js";

// What the page renders over (ADR 0022): null while loading (no layout, no error); after an error
// shownLayout(lockedLayout(layout), rows, Locked) when an older layout is held (kanban keeps its titles
// and icons through a failed refresh), else shownLayout(EMPTY_LAYOUT, rows, Locked); without an error
// shownLayout(layout, rows, Free).
export const pageLayout = (
	layout: BoardLayout | null,
	error: string | null,
	rows: readonly { stage: string }[],
): BoardLayout | null => {
	if (error !== null) {
		return shownLayout(
			layout ? lockedLayout(layout) : EMPTY_LAYOUT,
			rows,
			DragRule.Locked,
		);
	}

	return layout && shownLayout(layout, rows, DragRule.Free);
};

// Rows newest first (newestFirst) under each column of a shownLayout result, in column order.
export const groupByStage = (
	layout: BoardLayout,
	rows: readonly BoardRow[],
): StageGroup<BoardRow>[] => {
	const ordered = newestFirst(rows);

	return layout.columns.map((column) => ({
		column,
		rows: ordered.filter((row) => row.stage === column.stage),
	}));
};
