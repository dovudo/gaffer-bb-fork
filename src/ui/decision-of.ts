import type { QuestionViewData } from "../board/contract-questions.js";
import { Column, type TaskDetail } from "../board/ui.js";
import { decisionBrief } from "./decision-brief.js";
import type { DecisionBrief } from "./decision-types.js";
import { kanbanColumnOf } from "./stage-column.js";
import { lastStopReason } from "./timeline.js";

// The decision card's brief of a task waiting under Needs you, from the task and its questions, with the
// briefer's brief of the stop. The card, «Принять все рекомендации» (ADR 0074) and a decision by an owner rule
// (ADR 0077) read it alike.
export const decisionBriefOf = (
	detail: TaskDetail,
	questions: readonly QuestionViewData[],
): DecisionBrief => {
	const brief = decisionBrief({
		parked: kanbanColumnOf(detail) === Column.NeedsHuman,
		reason: lastStopReason(detail.history),
		actions: detail.actions,
		// The RPC's optional fields as the brief reads them (this file also builds under exactOptionalPropertyTypes).
		questions: questions.map((item) => ({
			...item,
			context: item.context ?? null,
			options: item.options ?? null,
			recommended: item.recommended ?? null,
			why: item.why ?? null,
		})),
		comments: detail.comments,
		conflict: Boolean(detail.ledger?.conflictStop),
		retry: detail.outageRetry ?? null,
	});

	return { ...brief, owner: detail.brief ?? null, taskKey: detail.task.key };
};
