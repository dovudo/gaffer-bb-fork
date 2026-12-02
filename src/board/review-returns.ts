import type { ReviewReturn } from "../store/index.js";
import { requireTaskByKey } from "./detail.js";
import { reviewDecisionOf } from "./review-decision.js";
import type { ReturnNotice } from "./schema-review-lane.js";
import type { BoardPorts } from "./types.js";

const CLOSED: readonly string[] = ["done", "canceled"];

// The notice a card shows (ADR 0083): the last return, until the task reaches Review again (the row is cleared
// then; a Review row hides it meanwhile), the task is closed, or the owner dismisses it.
export const returnNoticeOf = (
	notice: ReviewReturn | undefined,
	stage: string,
	inReview: boolean,
): ReturnNotice | undefined =>
	notice && notice.dismissedAt === null && !inReview && !CLOSED.includes(stage)
		? {
				reason: notice.reason,
				round: notice.round,
				maxRounds: notice.maxRounds,
				returns: notice.returns,
				at: notice.returnedAt,
			}
		: undefined;

export const reviewReturnHandlers = (ports: BoardPorts) => ({
	reviewDecision: (input: { key: string }) =>
		reviewDecisionOf(ports, input.key),
	reviewReturnDismiss: async (input: { key: string }) => {
		const task = requireTaskByKey(ports, input.key);

		ports.store.dismissReviewReturn(task.id, ports.now?.() ?? Date.now());
		ports.changed();

		return { ok: true };
	},
});
