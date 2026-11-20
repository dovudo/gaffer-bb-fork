import { beginReviews } from "./begin.js";
import { cardOf } from "./card.js";
import { closeFlagged, keepFlagged } from "./decide.js";
import type { ReviewDeps } from "./deps.js";
import { pollReviews, rememberRunning, type Seen } from "./poll.js";
import { due } from "./select.js";
import { LAST_REVIEW } from "./types.js";

const lastOf = (value: unknown) =>
	typeof value === "number" ? value : undefined;

const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

// The backlog review (ADR 0079): weekly from the engine's pass and on demand; one hidden agent thread per
// project with old backlog tasks; its report becomes the Inbox card, where only the owner closes or keeps.
export const createBacklogReview = (deps: ReviewDeps) => {
	let busy = false;
	// «Проверить бэклог» pressed while a pass was busy: the next pass starts the review.
	let requested = false;
	const seen: Seen = { polled: new Map(), live: new Set() };

	const running = () => deps.store.runningBacklogReviews();

	const once = async <Out>(work: () => Promise<Out>): Promise<Out | null> => {
		if (busy) {
			return null;
		}

		busy = true;

		try {
			return await work();
		} finally {
			busy = false;
		}
	};

	return {
		// From the engine's pass: watches the running reviews and starts the weekly one when due; never waits.
		tick: () => {
			void once(async () => {
				await pollReviews(deps, seen);

				if (
					requested ||
					due(
						await deps.mode(),
						lastOf(await deps.kv.get(LAST_REVIEW)),
						running().length > 0,
						deps.now(),
					)
				) {
					requested = false;
					await beginReviews(deps);
					rememberRunning(deps, seen);
				}
			}).catch((error: unknown) =>
				deps.warn(`backlog review: ${messageOf(error)}`),
			);
		},
		// «Проверить бэклог»: starts now unless one runs (a busy pass takes the request); `started` is how many
		// projects are being reviewed, null when the next pass starts it.
		runNow: async (): Promise<{ started: number | null; running: boolean }> => {
			if (running().length > 0) {
				return { started: 0, running: true };
			}

			const started = await once(async () => {
				const count = await beginReviews(deps);

				rememberRunning(deps, seen);

				return count;
			});

			requested = started === null;

			return { started, running: running().length > 0 };
		},
		card: async () =>
			cardOf(deps.store, deps.now(), lastOf(await deps.kv.get(LAST_REVIEW))),
		close: (taskIds: readonly string[]) => closeFlagged(deps, taskIds),
		keep: (taskIds: readonly string[]) => keepFlagged(deps, taskIds),
	};
};

export type BacklogReviewService = ReturnType<typeof createBacklogReview>;
