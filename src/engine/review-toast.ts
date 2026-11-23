import { KANBAN_SPEC, reviewActionsOf } from "../spec/index.js";
import type { Pinned } from "../versions/index.js";
import type { EngineStore } from "./types-store.js";

// A return older than this is not toasted: a restart must not toast old returns again.
const RECENT_MS = 5 * 60_000;

// Whether the stage is a Review stage under the task's pin (ADR 0082): its toast plays no chime.
export const reviewStage = (pinned: Pinned, stage: string) =>
	reviewActionsOf(pinned.ok ? pinned.spec : KANBAN_SPEC, stage) !== undefined;

// The toast of a task the check before Review just sent back (ADR 0083), once per return; null when there is none.
export const returnToast = (
	store: Pick<EngineStore, "getReviewReturn">,
	toasted: Map<string, number>,
	taskId: string,
	now: number,
) => {
	const notice = store.getReviewReturn(taskId);

	if (
		!notice ||
		now - notice.returnedAt > RECENT_MS ||
		(toasted.get(taskId) ?? 0) >= notice.returnedAt
	) {
		return null;
	}

	toasted.set(taskId, notice.returnedAt);

	return {
		reason: notice.reason,
		round: notice.round,
		maxRounds: notice.maxRounds,
	};
};
