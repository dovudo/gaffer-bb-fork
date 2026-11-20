import type { BacklogReview } from "../store/index.js";
import type { ReviewDeps } from "./deps.js";
import { NUDGE } from "./prompt.js";
import { GRACE_MS, REVIEW_TIMEOUT_MS } from "./types.js";

// One running review, as the briefer watches a brief: past its time it is given up; a thread that ended or went
// idle without a report is nudged once, then given up. A failed read is tried again on the next pass.
export const watchReview = async (deps: ReviewDeps, row: BacklogReview) => {
	const now = deps.now();
	const fail = (error: string) =>
		deps.store.failBacklogReview(row.id, error, now);

	if (now - row.startedAt > REVIEW_TIMEOUT_MS) {
		fail(`no report within ${REVIEW_TIMEOUT_MS / 60_000} minutes`);

		return;
	}

	const info = row.threadId
		? await deps.threads.get(row.threadId).catch(() => null)
		: null;

	if (!row.threadId || !info) {
		return;
	}

	if (info.deleted || info.status === "error") {
		fail(`the review thread ended as ${info.deleted ? "deleted" : "error"}`);

		return;
	}

	if (info.status !== "idle" || now - row.startedAt < GRACE_MS) {
		return;
	}

	if (row.nudgedAt === null) {
		await deps.threads.send(row.threadId, NUDGE).catch(() => {});
		deps.store.nudgeBacklogReview(row.id, now);
	} else if (now - row.nudgedAt > GRACE_MS) {
		fail("the review ended its turn without a report");
	}
};
