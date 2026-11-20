import type { ReviewerDown, ReviewerFailure, ReviewerKey } from "./types.js";

// A reviewer seen down is not spawned for this long; the next review after it probes it again.
export const HOLD_MS = 30 * 60_000;
// The second push goes out once the reviewer has been down this long.
export const DAY_MS = 24 * 60 * 60_000;

export const sameReviewer = (a: ReviewerKey, b: ReviewerKey) =>
	a.provider === b.provider && a.model === b.model && a.machine === b.machine;

export const firstLine = (text: string) =>
	(text.trim().split("\n")[0] ?? "").slice(0, 300);

// The list with this failure counted: a new record, or the old one with its last time, count and error updated.
export const withFailure = (
	list: readonly ReviewerDown[],
	failure: ReviewerFailure,
	now: number,
): ReviewerDown[] => {
	const found = list.find((item) => sameReviewer(item, failure));
	const error = firstLine(failure.error);
	const key = {
		provider: failure.provider,
		model: failure.model,
		machine: failure.machine,
	};

	if (!found) {
		return [
			...list,
			{
				...key,
				error,
				firstAt: now,
				lastAt: now,
				count: 1,
				place: failure.place,
				pushed: { down: false, day: false },
			},
		];
	}

	return list.map((item) =>
		item === found
			? {
					...item,
					error,
					lastAt: now,
					count: item.count + 1,
					place: failure.place ?? item.place,
				}
			: item,
	);
};

export const withoutReviewer = (
	list: readonly ReviewerDown[],
	key: ReviewerKey,
): ReviewerDown[] => list.filter((item) => !sameReviewer(item, key));

// Held back: recorded as down and last seen failing less than HOLD_MS ago.
export const heldOf = (
	list: readonly ReviewerDown[],
	key: ReviewerKey,
	now: number,
): ReviewerDown | null =>
	list.find((item) => sameReviewer(item, key) && now - item.lastAt < HOLD_MS) ??
	null;
