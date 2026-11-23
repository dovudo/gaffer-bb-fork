import type { BoardLayout, BoardRow } from "../board/ui.js";
import { LaneId } from "./lane-table.js";
import { groupByLane } from "./lanes.js";
import { inReview, needsYou } from "./needs-you.js";
import type { LaneGroup } from "./types-lanes.js";

// The cards under "Needs you": the lane holds every card that waits on the owner, the ones whose effect threw
// and the ones with a triage proposal included (groupByLane). The board's lane frame, the header counter, the
// filter chip and the bottleneck line (src/board/flow-stats.ts) read this one number.
export const needsYouCount = (groups: readonly LaneGroup[]): number =>
	groups.find((group) => group.id === LaneId.NeedsYou)?.rows.length ?? 0;

// needsYouCount over the shown layout (pageLayout); while there is none, or it has no Needs you lane, the
// per-row rule (needsYou) alone.
export const needsYouTotal = (
	layout: BoardLayout | null,
	rows: readonly BoardRow[],
): number => {
	const groups = layout === null ? [] : groupByLane(layout, rows);

	return groups.some((group) => group.id === LaneId.NeedsYou)
		? needsYouCount(groups)
		: rows.filter(needsYou).length;
};

// The cards in the Review lane (ADR 0082): the header's Review counter.
export const reviewTotal = (
	layout: BoardLayout | null,
	rows: readonly BoardRow[],
): number => {
	const groups = layout === null ? [] : groupByLane(layout, rows);
	const lane = groups.find((group) => group.id === LaneId.Review);

	return lane ? lane.rows.length : rows.filter(inReview).length;
};
