import type { AttemptMark } from "./types.js";

const OPENS_AFTER_FAILURE = new Set(["retry", "phase:impl", "run"]);

export const attemptMarks = (
	history: readonly { event: string; detail: string | null }[],
): AttemptMark[] => {
	let attempt = 0;
	let failed = false;
	let rebuilding: string | null | undefined;

	return history.map(({ event, detail }) => {
		if (event === "merge-range") {
			return { attempt, opens: false, rebuildFailure: false };
		}
		if (
			rebuilding !== undefined &&
			event === "attempt-failed" &&
			detail === rebuilding
		) {
			rebuilding = undefined;

			return { attempt, opens: false, rebuildFailure: true };
		}

		rebuilding = event === "rebuild" ? detail : undefined;

		const opens =
			event === "claimed" ||
			event === "rebuild" ||
			(failed && OPENS_AFTER_FAILURE.has(event));

		if (opens) {
			attempt += 1;
			failed = false;
		}
		if (event === "attempt-failed") {
			failed = true;
		}

		return { attempt, opens, rebuildFailure: false };
	});
};
