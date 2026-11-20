import type { QuestionViewData } from "../../../src/board/contract-questions.js";
import type { BoardLayout, TaskDetail } from "../../../src/board/ui.js";
import {
	type DecisionBrief,
	decisionBriefOf,
	laneOfStage,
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

	return showsDecisionCard(detail, lane)
		? decisionBriefOf(detail, questions)
		: null;
};
