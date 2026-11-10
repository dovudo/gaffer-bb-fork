import type { Route } from "./decide.js";

// At most this many waits per task; the next one goes to a person (ADR 0053). Reset when the task is done or
// put back in the backlog.
export const MAX_WAITS = 5;

// A wait that is already over by the time it is recorded still lets the system settle for this long.
export const PAST_WAIT_MS = 60_000;

const HOUR_MS = 3_600_000;

export type WaitInput = {
	// The waits the task has had so far.
	count: number;
	now: number;
	// The project's `maxWaitHours`.
	maxHours: number;
};

// The route of a wait verdict under the limits (ADR 0053); any other route is returned as it is. The tool
// already refuses a time in the past or over 24 hours, but the clock moves between the verdict and the
// record (and a restart replays), and the project's limit may be shorter than the tool's. So here a time that
// is not in the future becomes now + 1 minute, and one beyond the limit becomes the limit, each with a note
// for the task's comments. The sixth wait goes to a person.
export const limitedWait = (
	route: Route,
	input: WaitInput,
): { route: Route; note: string | null } => {
	if (route.to !== "wait") {
		return { route, note: null };
	}

	if (input.count >= MAX_WAITS) {
		return {
			route: {
				to: "human",
				reason: `Waited ${input.count} times already (the limit is ${MAX_WAITS}); the evaluator asked to wait again for ${route.waitFor}`,
			},
			note: null,
		};
	}

	const asked = Date.parse(route.until);
	const limit = input.now + input.maxHours * HOUR_MS;

	if (Number.isNaN(asked) || asked <= input.now) {
		const until = new Date(input.now + PAST_WAIT_MS).toISOString();

		return {
			route: { ...route, until },
			note: `the wait until ${route.until} is not in the future: waiting until ${until} instead`,
		};
	}

	if (asked > limit) {
		const until = new Date(limit).toISOString();

		return {
			route: { ...route, until },
			note: `the wait until ${route.until} is beyond the limit of ${input.maxHours} hours: waiting until ${until} instead`,
		};
	}

	return { route, note: null };
};
