import type { HermesClient } from "./client.js";
import type { HermesReview, Outcome } from "./types.js";

// `bb hermes review` is read at most once a minute, whoever asks (the sync, the triage, its wait).
export const MIN_READ_MS = 60_000;

export type Read = {
	outcome: Outcome<HermesReview>;
	// When the read started: an owner action after it is newer than what it says.
	readAt: number;
	// This call made the read; a cached answer is not applied again.
	fresh: boolean;
};

export const reviewReader = (
	client: Pick<HermesClient, "review">,
	now: () => number,
) => {
	let last: Omit<Read, "fresh"> | null = null;
	let reading: Promise<Omit<Read, "fresh">> | null = null;

	const fetch = async () => {
		const readAt = now();
		const outcome = await client.review();

		last = { outcome, readAt };

		return last;
	};

	return {
		read: async (): Promise<Read> => {
			if (last && now() - last.readAt < MIN_READ_MS) {
				return { ...last, fresh: false };
			}

			if (reading) {
				return { ...(await reading), fresh: false };
			}

			reading = fetch().finally(() => {
				reading = null;
			});

			return { ...(await reading), fresh: true };
		},
		// A review another command printed (review-start): it counts as the last read.
		put: (outcome: Outcome<HermesReview>, readAt: number) => {
			last = { outcome, readAt };
		},
	};
};

export type ReviewReader = ReturnType<typeof reviewReader>;
