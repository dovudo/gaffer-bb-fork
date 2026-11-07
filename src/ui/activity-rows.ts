import type { ActivityEvent } from "../board/ui.js";
import {
	SAME_MOMENT_MS,
	type SystemLine,
	systemLine,
} from "./system-comment.js";
import type { ActivityRow } from "./types.js";

// Gaffer's comments read through systemLine; a person's or agent's first line stays as written.
const lineOf = (event: ActivityEvent): SystemLine =>
	event.actor === "gaffer"
		? systemLine(event.text)
		: {
				text: event.text,
				actor: event.actor,
				tone: "neutral",
				stage: null,
				rest: null,
			};

interface Entry {
	event: ActivityEvent;
	line: SystemLine;
}

// A stage row repeats a non-stage Gaffer row of its task at the same moment;
// a failing stage (needs human) always stays, and comments never stand in for it.
const repeats = (entry: Entry, entries: readonly Entry[]) =>
	entry.line.stage !== null &&
	entry.line.tone !== "bad" &&
	entries.some(
		(other) =>
			other.event.actor === "gaffer" &&
			other.line.stage === null &&
			other.event.taskKey === entry.event.taskKey &&
			Math.abs(other.event.at - entry.event.at) <= SAME_MOMENT_MS,
	);

// Feed rows of the tracker activity view, in the order given (newest first).
// `firstOfRun` marks where the task changes, so its key and title show once.
export const activityRows = (
	events: readonly ActivityEvent[],
): ActivityRow[] => {
	const entries = events.map((event) => ({ event, line: lineOf(event) }));
	const rows: ActivityRow[] = [];

	for (const entry of entries) {
		if (repeats(entry, entries)) {
			continue;
		}

		const { event, line } = entry;

		rows.push({
			taskKey: event.taskKey,
			title: event.title,
			at: event.at,
			actor: line.actor,
			text: line.text,
			tone: line.tone,
			comment: event.actor !== "gaffer",
			firstOfRun: rows.at(-1)?.taskKey !== event.taskKey,
		});
	}

	return rows;
};
