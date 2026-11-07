import {
	SAME_MOMENT_MS,
	type SystemLine,
	systemLine,
} from "./system-comment.js";
import type { FeedComment, FeedItem, TimelineItem } from "./types.js";

// A quiet stage comment repeats any history item of the moment; a "by You" comment repeats
// the person's own. A failing stage (needs human) is never a repeat.
const repeatsHistory = (
	line: SystemLine,
	at: number,
	history: readonly TimelineItem[],
) =>
	line.tone !== "bad" &&
	(line.stage !== null || line.actor === "you") &&
	history.some(
		(item) =>
			Math.abs(item.at - at) <= SAME_MOMENT_MS &&
			(line.stage !== null || item.actor === line.actor),
	);

// A Gaffer comment as one event line, or nothing when history already shows the moment.
export const systemItem = <Comment extends FeedComment>(
	comment: Comment,
	history: readonly TimelineItem[],
): FeedItem<Comment> | null => {
	const line = systemLine(comment.body);

	if (repeatsHistory(line, comment.createdAt, history)) {
		return null;
	}

	return {
		kind: "event",
		at: comment.createdAt,
		text: line.text,
		tone: line.tone,
		actor: line.actor,
		...(line.rest ? { detail: line.rest } : {}),
	};
};
