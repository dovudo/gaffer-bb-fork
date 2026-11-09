import type { Threads } from "../threads/index.js";

export const SWEEP_EVERY = 20;

type Candidate = { threadId: string };

export type SweepDeps = {
	threads: Pick<Threads, "waiting">;
	escalate: (threadId: string, text: string | null) => Promise<unknown>;
	warn: (message: string) => void;
	every?: number;
};

// Catches a pending interaction the `interaction.pending` event missed (the plugin was down or reloading):
// every `every` passes it asks each builder thread of a task in building whether it waits for an answer.
// A thread is escalated once per wait; it is forgotten when it stops waiting.
export const createSweep = (deps: SweepDeps) => {
	const every = deps.every ?? SWEEP_EVERY;
	const handled = new Set<string>();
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

			for (const { threadId } of list) {
				try {
					const waiting = await deps.threads.waiting(threadId);

					if (!waiting) {
						handled.delete(threadId);
					} else if (!handled.has(threadId)) {
						handled.add(threadId);
						await deps.escalate(threadId, waiting.text);
					}
				} catch (error) {
					deps.warn(`sweep of ${threadId}: ${String(error)}`);
				}
			}
		},
	};
};
