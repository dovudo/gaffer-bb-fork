import type { QuestionViewData } from "../board/contract-questions.js";
import type { BoardLayout, TaskDetail } from "../board/ui.js";
import { decisionBriefOf } from "./decision-of.js";
import { showsDecisionCard } from "./decision-shown.js";
import type { DecisionBrief } from "./decision-types.js";
import { laneOfStage } from "./lanes.js";

/** The decision card's brief for a task in the Needs you lane (null elsewhere), from the task and its questions,
 * with the briefer's brief of the stop. The card, «Принять все рекомендации» (ADR 0074) and Focus read it alike. */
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
