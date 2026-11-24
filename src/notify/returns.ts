import { BODY_LIMIT, clip, cut, TITLE_LIMIT } from "./message.js";
import type { Seen } from "./notifier.js";
import { type Message, NotifyMode, type Send } from "./types.js";

// A task the check before Review sent back (ADR 0083), as the store keeps it.
export type ReturnRef = {
	taskId: string;
	reason: string;
	round: number;
	maxRounds: number;
	returns: number;
	returnedAt: number;
	pushedAt: number | null;
};

export type ReturnFeed = {
	list: () => ReturnRef[];
	pushed: (taskIds: readonly string[], at: number) => void;
};

// The owner is told from the second return in a row on; the first one only shows on the card.
export const FIRST_PUSHED_RETURN = 2;

export const returnsMessage = (
	items: readonly { key: string; ref: ReturnRef }[],
): Message => ({
	title: clip(
		`Вернулись в работу: ${items.map((item) => item.key).join(", ")}`,
		TITLE_LIMIT,
	),
	body: cut(
		items
			.map(
				({ key, ref }) =>
					`${key}: не прошла проверку перед Review: ${clip(ref.reason, 90)}. Круг ${ref.round}/${ref.maxRounds}`,
			)
			.join("\n"),
		BODY_LIMIT,
	),
});

const due = (ref: ReturnRef) =>
	ref.returns >= FIRST_PUSHED_RETURN &&
	(ref.pushedAt === null || ref.pushedAt < ref.returnedAt);

// Pushes the returns that are due in one message, once each, after the same window the stage entries wait; a
// failed send is tried again a window later. Tasks the pass did not see, or closed ones, are left out.
export const createReturnPush = (deps: {
	feed: ReturnFeed;
	send: Send;
	now: () => number;
	warn: (message: string) => void;
	windowMs: number;
}) => {
	let retryAt = 0;

	return async (seen: readonly Seen[], mode: NotifyMode) => {
		const now = deps.now();
		const live = new Map(
			seen
				.filter((item) => item.stage !== "done" && item.stage !== "canceled")
				.map((item) => [item.taskId, item]),
		);
		const items = deps.feed
			.list()
			.filter(due)
			.flatMap((ref) => {
				const item = live.get(ref.taskId);

				return item ? [{ key: item.key, ref }] : [];
			});

		if (
			mode === NotifyMode.Off ||
			items.length === 0 ||
			retryAt > now ||
			items.some((item) => now - item.ref.returnedAt < deps.windowMs)
		) {
			return;
		}

		try {
			await deps.send(returnsMessage(items));
			deps.feed.pushed(
				items.map((item) => item.ref.taskId),
				now,
			);
			retryAt = 0;
		} catch (error) {
			deps.warn(`notify: could not send the returns: ${String(error)}`);
			retryAt = now + deps.windowMs;
		}
	};
};
