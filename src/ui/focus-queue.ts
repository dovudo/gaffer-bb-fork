// What waits for the owner in Focus (ADR 0093, 0094): the decisions and the start questions not put off, each in
// its section's order. The Focus view, «Ждут меня» and `bb gaffer-bb queue` count the same rows.
import type { OrderRow } from "./focus-compare.js";
import { focusGroups } from "./focus-order.js";
import { type StartRow, shownStarts } from "./focus-start.js";
import type { LaneId } from "./lane-table.js";

export type FocusQueue<Row> = { decide: Row[]; start: Row[] };

export const focusQueue = <Row extends OrderRow & StartRow>(
	rows: readonly Row[],
	laneOf: (row: Row) => LaneId | undefined,
	snoozed: readonly string[] = [],
): FocusQueue<Row> => {
	const groups = focusGroups(rows, laneOf);

	return {
		decide: groups.decide,
		start: shownStarts(groups.start, snoozed),
	};
};

export const queueCount = (queue: FocusQueue<unknown>) =>
	queue.decide.length + queue.start.length;
