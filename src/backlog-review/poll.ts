import type { ReviewDeps } from "./deps.js";
import { POLL_MS } from "./types.js";
import { watchReview } from "./watch.js";

// When each review was last read, and the threads of the reviews seen running.
export type Seen = { polled: Map<number, number>; live: Set<string> };

// The threads of the reviews running now, so their end is seen even when it comes before the next read.
export const rememberRunning = (deps: ReviewDeps, seen: Seen) => {
	for (const row of deps.store.runningBacklogReviews()) {
		if (row.threadId) {
			seen.live.add(row.threadId);
		}
	}
};

// Reads each running review now and then; a thread whose review is over is stopped and archived, once.
export const pollReviews = async (deps: ReviewDeps, seen: Seen) => {
	const { polled, live } = seen;
	const running = () => deps.store.runningBacklogReviews();
	const now = deps.now();
	const rows = running();

	for (const row of rows) {
		if (row.threadId) {
			live.add(row.threadId);
		}

		if (now - (polled.get(row.id) ?? Number.NEGATIVE_INFINITY) >= POLL_MS) {
			polled.set(row.id, now);
			await watchReview(deps, row);
		}
	}

	const still = new Set(
		running().flatMap((row) => (row.threadId ? [row.threadId] : [])),
	);

	for (const threadId of [...live].filter((one) => !still.has(one))) {
		live.delete(threadId);
		deps.changed();
		void deps.threads
			.stop(threadId)
			.catch(() => {})
			.then(() => deps.threads.archive(threadId))
			.catch(() => {});
	}
};
