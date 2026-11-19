import type { HermesClient } from "./client.js";
import type { HermesDeps } from "./deps.js";
import type { ReviewReader } from "./reader.js";
import {
	FailureKind,
	type HermesReview,
	type Outcome,
	RunState,
} from "./types.js";

// A finished review younger than this is used as it is; the triage does not start another.
export const RECENT_MS = 60 * 60_000;
// While a review runs, it is read again every minute, at most this many times (Hermes gives up at 45 min).
export const WAIT_READS = 50;
const WAIT_MS = 60_000;

type Got = Outcome<{ review: HermesReview; readAt: number }>;

type ObtainDeps = Pick<HermesDeps, "now" | "sleep"> & {
	client: Pick<HermesClient, "start">;
};

const settled = async (
	deps: ObtainDeps,
	reader: ReviewReader,
	first: Got,
): Promise<Got> => {
	let got = first;

	for (
		let turn = 0;
		turn < WAIT_READS &&
		got.ok &&
		got.value.review.run.state === RunState.Running;
		turn += 1
	) {
		await deps.sleep(WAIT_MS);
		const read = await reader.read();

		got = read.outcome.ok
			? { ok: true, value: { review: read.outcome.value, readAt: read.readAt } }
			: read.outcome;
	}

	return got;
};

// The review the triage mirrors: the last one if it finished within the hour, else a new one
// (`review-start --wait`), waited for while it runs. A run already going is waited for, not started again.
export const obtainReview = async (
	deps: ObtainDeps,
	reader: ReviewReader,
): Promise<Got> => {
	const read = await reader.read();

	if (!read.outcome.ok) {
		return read.outcome;
	}

	const last: Got = {
		ok: true,
		value: { review: read.outcome.value, readAt: read.readAt },
	};
	const { run } = read.outcome.value;
	const recent =
		run.state === RunState.Finished &&
		run.finishedAt !== null &&
		deps.now() - run.finishedAt < RECENT_MS;

	if (run.state === RunState.Running || recent) {
		return settled(deps, reader, last);
	}

	const startedAt = deps.now();
	const started = await deps.client.start();

	if (started.ok) {
		reader.put(started, startedAt);

		return settled(deps, reader, {
			ok: true,
			value: { review: started.value, readAt: startedAt },
		});
	}

	return started.failure.kind === FailureKind.Timeout
		? settled(deps, reader, {
				ok: true,
				value: {
					review: {
						...read.outcome.value,
						run: { ...run, state: RunState.Running },
					},
					readAt: read.readAt,
				},
			})
		: started;
};
