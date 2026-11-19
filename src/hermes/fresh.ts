import type { Store } from "../store/index.js";
import type { HermesDeps } from "./deps.js";
import { mirrorItems } from "./mirror.js";
import { HERMES_PREFIX } from "./project.js";
import { Bucket, type HermesReview, RunState } from "./types.js";

// Whether the sync may add tasks: the Hermes project exists (the first mirror made it) and is not archived.
export const hermesOn = (store: Pick<Store, "getProjectByPrefix">) => {
	const project = store.getProjectByPrefix(HERMES_PREFIX);

	return project !== undefined && project.archivedAt === null;
};

// New cards from Hermes' own review (ADR 0071): a finished review newer than the last one mirrored gets a task
// for each card waiting for the owner that has none yet, the triage's way. A session that has a task (open,
// done or not needed) is never given a second one. Returns how many tasks were made.
export const mirrorFresh = async (deps: HermesDeps, review: HermesReview) => {
	const { state, finishedAt } = review.run;
	const last = deps.store.hermesMirroredAt();

	if (
		state !== RunState.Finished ||
		finishedAt === null ||
		(last !== null && finishedAt <= last) ||
		!hermesOn(deps.store)
	) {
		return 0;
	}

	const fresh = review.items.filter(
		(item) =>
			item.bucket === Bucket.WaitingForMe &&
			deps.store.hermesBySession(item.sessionId) === undefined,
	);
	const { created } = await mirrorItems(deps, fresh);

	deps.store.setHermesMirroredAt(finishedAt);

	return created;
};
