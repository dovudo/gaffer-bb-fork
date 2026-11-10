// What the queue remembers between passes: failures in a row and when a failed start may be tried again. A
// restart forgets both; the give-up itself is written into the task's data.
export type QueueState = {
	errors: Map<string, number>;
	retryAt: Map<string, number>;
};

export const queueState = (): QueueState => ({
	errors: new Map(),
	retryAt: new Map(),
});

// A failed start is tried again no sooner than this, so a task is not given up on by passes a second apart.
export const QUEUE_RETRY_MS = 30_000;
export const MAX_QUEUE_ERRORS = 3;
