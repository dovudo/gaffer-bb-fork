import type { Threads } from "../threads/index.js";

export const SWEEP_EVERY = 20;

type Candidate = { threadId: string };

export type SweepDeps = {
	threads: Pick<Threads, "waiting" | "get">;
	escalate: (threadId: string, text: string | null) => Promise<unknown>;
	warn: (message: string) => void;
	// Recovers a dropped idle event: called for a builder thread seen idle on two sweeps in a row.
	finished?: (threadId: string) => Promise<unknown>;
	// A builder thread that is still running is checked against its round's token slice (ADR 0052); true when
	// the round was cut (the thread is stopped and the stage completed), so nothing else is done for it now.
	overRound?: (threadId: string) => Promise<boolean>;
	every?: number;
};

// Catches a pending interaction the `interaction.pending` event missed (the plugin was down or reloading):
// every `every` passes it asks each builder thread of a task in building whether it waits for an answer.
// A thread is escalated once per wait; it is forgotten when it stops waiting.
// It also catches a dropped idle event (one that arrived while an effect ran, e.g. during a steer): a builder
// thread that is idle and not waiting on two sweeps in a row is handed to `finished`, the same path as the
// idle event. Two sightings, not one, so a thread that was just steered and has not started is not finished.
export const createSweep = (deps: SweepDeps) => {
	const every = deps.every ?? SWEEP_EVERY;
	const handled = new Set<string>();
	let idleSeen = new Set<string>();
	let candidates: Candidate[] = [];
	let passes = 0;

	return {
		building: (threadId: string) => {
			candidates.push({ threadId });
		},
		pass: async () => {
			const list = candidates;
			candidates = [];
			passes += 1;

			if ((passes - 1) % every !== 0) {
				return;
			}

			const seenBefore = idleSeen;
			idleSeen = new Set<string>();

			for (const { threadId } of list) {
				try {
					const waiting = await deps.threads.waiting(threadId);

					if (waiting) {
						if (!handled.has(threadId)) {
							handled.add(threadId);
							await deps.escalate(threadId, waiting.text);
						}
						continue;
					}

					handled.delete(threadId);

					if (deps.overRound && (await deps.overRound(threadId))) {
						continue;
					}

					if (!deps.finished) {
						continue;
					}

					const info = await deps.threads.get(threadId);

					if (info.deleted || info.status !== "idle") {
						continue;
					}

					if (seenBefore.has(threadId)) {
						await deps.finished(threadId);
					} else {
						idleSeen.add(threadId);
					}
				} catch (error) {
					deps.warn(`sweep of ${threadId}: ${String(error)}`);
				}
			}
		},
	};
};
