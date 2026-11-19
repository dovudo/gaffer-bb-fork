import type { BoardLayout, BoardRow } from "../board/ui.js";
import { ColumnRole } from "../spec/column-role.js";
import { newestFirst } from "./filter-rows.js";
import { HIDDEN_WHEN_EMPTY, LANES, LaneId } from "./lane-table.js";
import type { LaneGroup } from "./types-lanes.js";

// The lane of a shownLayout stage: its column's role; a stage without a column is not in any lane.
export const laneOfStage = (
	layout: BoardLayout,
	stage: string,
): LaneId | undefined => {
	const role = layout.columns.find((column) => column.stage === stage)?.role;

	return LANES.find((lane) => lane.role === role)?.id;
};

// The lanes of a shownLayout result in lane order, each with its stages' columns in layout order and the
// rows in them, newest first; a lane with no stage is left out. Every column lands in exactly one lane. A row
// with a pending triage proposal sits in Needs you whatever its stage (ADR 0063), when the layout has that lane.
export const groupByLane = (
	layout: BoardLayout,
	rows: readonly BoardRow[],
): LaneGroup[] => {
	const ordered = newestFirst(rows);
	const hasNeedsYou = layout.columns.some(
		(column) => column.role === ColumnRole.Attention,
	);
	const proposed = (row: BoardRow) => hasNeedsYou && Boolean(row.proposal);

	return LANES.map((lane) => {
		const columns = layout.columns.filter(
			(column) => column.role === lane.role,
		);
		const stages = new Set(columns.map((column) => column.stage));

		return {
			id: lane.id,
			title: lane.title,
			icon: lane.icon,
			columns,
			rows: ordered.filter((row) =>
				lane.id === LaneId.NeedsYou
					? proposed(row) || stages.has(row.stage)
					: stages.has(row.stage) && !proposed(row),
			),
		};
	}).filter((group) => group.columns.length > 0);
};

// The lanes the board draws: Waiting and Goals only while they hold a card.
export const boardLanes = (groups: readonly LaneGroup[]): LaneGroup[] =>
	groups.filter(
		(group) => group.rows.length > 0 || !HIDDEN_WHEN_EMPTY.has(group.id),
	);

// The lanes the list draws: the ones that hold a card.
export const listLanes = (groups: readonly LaneGroup[]): LaneGroup[] =>
	groups.filter((group) => group.rows.length > 0);

// The title of the stage's own column, shown as a chip on a card of a lane that holds several stages.
export const stageChip = (group: LaneGroup, stage: string): string | null =>
	group.columns.length > 1
		? (group.columns.find((column) => column.stage === stage)?.title ?? stage)
		: null;
