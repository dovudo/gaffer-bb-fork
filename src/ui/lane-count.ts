import type { BoardLayout, BoardRow } from "../board/ui.js";
import { LaneId } from "./lane-table.js";
import { groupByLane } from "./lanes.js";
import { needsYou } from "./needs-you.js";
import type { LaneGroup } from "./types-lanes.js";

// The cards under "Needs you": the lane's own cards plus the cards of other lanes whose effect threw (they
// wait on a person in whatever stage they stopped, src/engine/failed.ts) or that hold a triage proposal. The board's lane frame, the
// header counter and the filter chip read this one number.
export const needsYouCount = (
	groups: readonly LaneGroup[],
	rows: readonly BoardRow[],
): number => {
	const lane = groups.find((group) => group.id === LaneId.NeedsYou);
	const inLane = new Set((lane?.rows ?? []).map((row) => row.key));

	return (
		inLane.size +
		rows.filter(
			(row) => (row.effectError || row.proposal) && !inLane.has(row.key),
		).length
	);
};

// needsYouCount over the shown layout (pageLayout); while there is none, the per-row rule (needsYou) alone.
export const needsYouTotal = (
	layout: BoardLayout | null,
	rows: readonly BoardRow[],
): number =>
	layout === null
		? rows.filter(needsYou).length
		: needsYouCount(groupByLane(layout, rows), rows);
