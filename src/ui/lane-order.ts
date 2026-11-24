import type { BoardRow, Priority } from "../board/ui.js";
import { LaneId } from "./lane-table.js";
import { needsYou } from "./needs-you.js";
import { PRIORITIES } from "./priorities.js";

// The order the board's columns and the list's sections are drawn in: Needs you first, so what waits for the
// owner is on screen, then the lanes in flow order with Review (ADR 0082) and PR / merge right before Done.
export const SHOWN_LANE_ORDER: readonly LaneId[] = [
	LaneId.NeedsYou,
	LaneId.Backlog,
	LaneId.Start,
	LaneId.Planning,
	LaneId.Working,
	LaneId.Checking,
	LaneId.Waiting,
	LaneId.Goals,
	LaneId.Review,
	LaneId.Pr,
	LaneId.Done,
	LaneId.Canceled,
];

const rank = (priority: Priority) => PRIORITIES.indexOf(priority);

// The rows of one list lane: cards that wait on a person first, then by priority (urgent first), then the
// most recently updated, then the newest number so the order is stable.
export const listOrder = (rows: readonly BoardRow[]): BoardRow[] =>
	[...rows].sort(
		(a, b) =>
			Number(needsYou(b)) - Number(needsYou(a)) ||
			rank(a.priority) - rank(b.priority) ||
			b.updatedAt - a.updatedAt ||
			b.number - a.number,
	);
