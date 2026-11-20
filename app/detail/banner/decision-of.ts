import type { QuestionViewData } from "../../../src/board/contract-questions.js";
import {
	type BoardLayout,
	Column,
	type TaskDetail,
} from "../../../src/board/ui.js";
import {
	type DecisionBrief,
	decisionBrief,
	kanbanColumnOf,
	laneOfStage,
	lastStopReason,
	showsConflictActions,
	showsDecisionCard,
} from "../../../src/ui/index.js";

/** The decision card's brief for a task in the Needs you lane (null elsewhere), from the task and its questions,
 * with the briefer's brief of the stop. The card and «Принять все рекомендации» read it alike (ADR 0074). */
export const decisionOf = (
	detail: TaskDetail,
	layout: BoardLayout | null,
	questions: readonly QuestionViewData[],
): DecisionBrief | null => {
	const lane = layout ? laneOfStage(layout, detail.stage) : undefined;

	if (!showsDecisionCard(detail, lane)) {
		return null;
	}

	const brief = decisionBrief({
		parked: kanbanColumnOf(detail) === Column.NeedsHuman,
		reason: lastStopReason(detail.history),
		actions: detail.actions,
		questions,
		comments: detail.comments,
		conflict: showsConflictActions(detail.ledger),
		retry: detail.outageRetry ?? null,
	});

	// The briefer's brief of this stop, when there is one (ADR 0069).
	return { ...brief, owner: detail.brief ?? null, taskKey: detail.task.key };
};
