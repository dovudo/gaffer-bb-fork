import { ALL_TRACKER_ID } from "../board/ui.js";
import { focusQueue } from "../ui/index.js";
import { decideEntry, startEntry, unreadEntry } from "./entry.js";
import { lanesOf } from "./lanes.js";
import type { FocusSource, Queue } from "./types.js";

// What waits for the owner (ADR 0094): the Focus decisions in their order, then its start questions in theirs.
// Without a project every project's. A put-off start question is put off in a browser only: it is listed.
export const readQueue = async (
	source: FocusSource,
	trackerId: string = ALL_TRACKER_ID,
): Promise<Queue> => {
	const rows = await source.rows(trackerId);
	const lanes = await lanesOf(source, rows);
	const queue = focusQueue(rows, lanes.laneOf);
	const decide = await Promise.all(
		queue.decide.map((row) =>
			decideEntry(source, lanes.layoutOf(row), row).catch(() =>
				unreadEntry(source, row),
			),
		),
	);
	const start = queue.start.map((row) => startEntry(source, row));

	return {
		items: [...decide, ...start].map((entry) => entry.item),
		counts: { decide: decide.length, start: start.length },
	};
};
