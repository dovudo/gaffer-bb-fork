import type { Store } from "../store/index.js";
import type { Threads } from "../threads/index.js";

// A closed task's threads are archived this long after it closed, so the owner still sees the final message.
export const TIDY_GRACE_MS = 10 * 60_000;
// Archives one pass makes at most, so the backfill of many old tasks does not hold the projection pass up.
export const TIDY_BATCH = 20;
// A thread whose archive failed this many times is left as it is.
export const MAX_TIDY_TRIES = 3;

export type TidyDeps = {
	store: Pick<
		Store,
		| "listUntidiedThreads"
		| "listTidiedThreads"
		| "markThreadTidied"
		| "listStageVisits"
		| "getSettings"
	>;
	threads: Pick<Threads, "archive" | "unarchive">;
	now: () => number;
	warn: (message: string) => void;
};

// What the projection pass tells the tidy about one task.
export type TidyTask = {
	taskId: string;
	projectId: string;
	// The task is done or canceled.
	closed: boolean;
	// The task's builder thread, if it has one.
	builderThreadId: string | null;
};
