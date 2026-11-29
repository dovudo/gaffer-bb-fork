// What «Идёт сейчас» says of an agent at work (ADR 0091): the task's newest line of the activity feed, read as the
// Activity view reads it, else its stage.
import type { ActivityEvent } from "../board/ui.js";
import { activityRows } from "./activity-rows.js";
import { clipLine } from "./decision-happened.js";

const MAX_LINE = 140;

// The newest feed line of each task (the feed is newest first).
export const latestLines = (events: readonly ActivityEvent[]) => {
	const lines = new Map<string, string>();

	for (const row of activityRows(events)) {
		if (!lines.has(row.taskKey)) {
			lines.set(row.taskKey, clipLine(row.text, MAX_LINE));
		}
	}

	return lines;
};

export const runningLine = (
	lines: ReadonlyMap<string, string>,
	taskKey: string,
	stageTitle: string,
) => lines.get(taskKey) ?? `Агент работает: ${stageTitle}`;
