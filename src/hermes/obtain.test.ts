import { describe, expect, it } from "vitest";
import { recordedReview } from "../../test/fakes/hermes-cli.js";
import { obtainReview, RECENT_MS } from "./obtain.js";
import { reviewReader } from "./reader.js";
import {
	FailureKind,
	type HermesReview,
	type Outcome,
	RunState,
} from "./types.js";

const FINISHED_AT = recordedReview().run.finishedAt ?? 0;

const withRun = (state: RunState): HermesReview => {
	const review = recordedReview();

	return { ...review, run: { ...review.run, state } };
};

// `review` answers from a list (the last one repeats); `start` answers once with `start`.
const world = (
	reviews: HermesReview[],
	start: Outcome<HermesReview>,
	now = FINISHED_AT + 1000,
) => {
	const clock = { now };
	const calls = { review: 0, start: 0 };
	const client = {
		review: async (): Promise<Outcome<HermesReview>> => {
			calls.review += 1;

			return {
				ok: true,
				value:
					reviews[Math.min(calls.review, reviews.length) - 1] ??
					withRun(RunState.Idle),
			};
		},
		start: async () => {
			calls.start += 1;

			return start;
		},
	};
	const deps = {
		client,
		now: () => clock.now,
		sleep: async (ms: number) => {
			clock.now += ms;
		},
	};

	return {
		calls,
		run: () => obtainReview(deps, reviewReader(client, deps.now)),
	};
};

const finished = withRun(RunState.Finished);
const startedOk: Outcome<HermesReview> = { ok: true, value: finished };

describe("the review the triage mirrors", () => {
	it("uses a review that finished within the hour", async () => {
		const w = world([finished], startedOk);
		const got = await w.run();

		expect(got.ok).toBe(true);
		expect(w.calls).toEqual({ review: 1, start: 0 });
	});

	it("starts a new review when the last one is older", async () => {
		const w = world([finished], startedOk, FINISHED_AT + RECENT_MS + 1);

		expect((await w.run()).ok).toBe(true);
		expect(w.calls.start).toBe(1);
	});

	it("waits for a review that runs, reading once a minute", async () => {
		const running = withRun(RunState.Running);
		const w = world([running, running, finished], startedOk);
		const got = await w.run();

		expect(got.ok && got.value.review.run.state).toBe(RunState.Finished);
		expect(w.calls).toEqual({ review: 3, start: 0 });
	});

	it("keeps waiting when --wait ran out and stops on a refusal", async () => {
		const old = FINISHED_AT + RECENT_MS + 1;
		const timedOut = world(
			[finished, finished],
			{ ok: false, failure: { kind: FailureKind.Timeout, message: "" } },
			old,
		);

		expect((await timedOut.run()).ok).toBe(true);
		expect(timedOut.calls.review).toBe(2);

		const refusal: Outcome<HermesReview> = {
			ok: false,
			failure: { kind: FailureKind.Refused, message: "Hermes: занят" },
		};
		const refused = world([finished], refusal, old);

		expect(await refused.run()).toEqual(refusal);
	});
});
