import type { ActivityEvent } from "../board/ui.js";

const SECOND_MS = 1000;

// An activity event of a test feed, `seconds` from the epoch.
export const activityEvent = (
	taskKey: string,
	seconds: number,
	actor: ActivityEvent["actor"],
	text: string,
): ActivityEvent => ({
	taskKey,
	title: `title ${taskKey}`,
	at: seconds * SECOND_MS,
	event: actor === "gaffer" ? "gaffer" : "comment",
	actor,
	text,
});
