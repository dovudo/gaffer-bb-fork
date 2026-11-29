import type { BoardLayout } from "../board/ui.js";
import { laneMoveIn } from "./lane-drop.js";
import { laneRefusalIn } from "./lane-refusal.js";
import { LaneId } from "./lane-table.js";
import type { LaneGroup } from "./types-lanes.js";
import type { DropRow } from "./types-layout.js";

// The lanes the drop strip offers while a card is dragged: the terminal ones, often off screen to the right.
const STRIP_LANES: ReadonlySet<LaneId> = new Set([
	LaneId.Done,
	LaneId.Canceled,
]);

export interface StripTarget {
	lane: LaneGroup;
	// The lane takes the drop: laneMoveIn, the same rule as the board's lane (useDrag's `allowed`).
	enabled: boolean;
	// Why it does not, as the lane itself says it (laneRefusalIn); null for the card's own lane.
	refusal: string | null;
}

// The drop strip's targets, in board order: the terminal lanes among `groups` (the board's lanes).
export const stripTargets = (
	layout: BoardLayout,
	groups: readonly LaneGroup[],
	from: string,
	row: DropRow,
): StripTarget[] =>
	groups
		.filter((group) => STRIP_LANES.has(group.id))
		.map((lane) => ({
			lane,
			enabled: laneMoveIn(layout, lane, from, row) !== null,
			refusal: laneRefusalIn(layout, groups, lane, from, row),
		}));
