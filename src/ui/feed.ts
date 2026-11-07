import { eventText } from "./event-text.js";
import { systemItem } from "./feed-system.js";
import { buildTimeline } from "./timeline.js";
import type {
	FeedComment,
	FeedItem,
	FeedTaskEvent,
	RawEvent,
} from "./types.js";

const PACKET_PREFIX = "**Review: ";

export interface FeedInput<Comment extends FeedComment> {
	comments: readonly Comment[];
	history: readonly RawEvent[];
	events: readonly FeedTaskEvent[];
	packetId?: string | null | undefined;
}

const packetOf = <Comment extends FeedComment>(input: FeedInput<Comment>) =>
	input.packetId ??
	[...input.comments]
		.reverse()
		.find((comment) => comment.body.startsWith(PACKET_PREFIX))?.id ??
	null;

export const buildFeed = <Comment extends FeedComment>(
	input: FeedInput<Comment>,
) => {
	const packetId = packetOf(input);
	const history = buildTimeline(input.history).flatMap((group) => group.items);
	const items: FeedItem<Comment>[] = [];

	for (const comment of input.comments) {
		if (comment.id === packetId) {
			continue;
		}

		const item =
			comment.actor === "gaffer"
				? systemItem(comment, history)
				: { kind: "comment" as const, at: comment.createdAt, comment };

		if (item) {
			items.push(item);
		}
	}

	for (const item of history) {
		items.push({
			kind: "event",
			at: item.at,
			text: item.title,
			tone: item.tone,
			actor: item.actor,
			...(item.detail ? { detail: item.detail } : {}),
		});
	}

	for (const event of input.events) {
		for (const text of eventText(event)) {
			items.push({
				kind: "event",
				at: event.at,
				text,
				tone: "neutral",
				actor: "gaffer",
			});
		}
	}

	return items.sort((a, b) => a.at - b.at);
};
