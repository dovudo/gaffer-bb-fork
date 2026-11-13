import type { BoardLayout } from "../board/ui.js";
import { DRIVEN_BY_GAFFER } from "./lane-table.js";
import { humanMoveIn } from "./layout-drop.js";
import type { LaneGroup } from "./types-lanes.js";
import type { DropRow } from "./types-layout.js";

const isIn = (group: LaneGroup, stage: string) =>
	group.columns.some((column) => column.stage === stage);

// The stages of the lane that take the dragged task, by humanMoveIn per stage (the same rules a column drop
// had). The card's own lane takes nothing: its panel offers the moves between its stages. The lanes gaffer
// drives (Planning, Working, Checking, PR / merge) take nothing.
const takers = (
	layout: BoardLayout,
	group: LaneGroup,
	from: string,
	row: DropRow,
): string[] =>
	DRIVEN_BY_GAFFER.has(group.id) || isIn(group, from)
		? []
		: group.columns
				.filter((column) => humanMoveIn(layout, from, column.stage, row))
				.map((column) => column.stage);

// Where a drop on the lane moves the task: its only taker stage; null when none or several stages take it,
// and always for a lane gaffer drives and the card's own lane.
export const laneMoveIn = (
	layout: BoardLayout,
	group: LaneGroup,
	from: string,
	row: DropRow,
): { stage: string } | null => {
	const stages = takers(layout, group, from, row);
	const [only] = stages;

	return stages.length === 1 && only !== undefined ? { stage: only } : null;
};

// How many stages of the lane take the task (laneRefusalIn tells none from several).
export const takerCount = (
	layout: BoardLayout,
	group: LaneGroup,
	from: string,
	row: DropRow,
): number => takers(layout, group, from, row).length;
