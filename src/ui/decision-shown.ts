import { Column } from "../board/ui.js";
import { AnswerTo, type DecisionBrief } from "./decision-types.js";
import { LaneId } from "./lane-table.js";
import { kanbanColumnOf } from "./stage-column.js";

// The open question the card asks, so the Questions section does not show it twice.
export const briefQuestionId = (brief: DecisionBrief | null) =>
	brief?.answer?.to === AnswerTo.Question ? brief.answer.questionId : null;

// The card replaces the stage's buttons for every task in the Needs you and Review lanes, and for a parked task
// when the layout is not loaded yet.
export const showsDecisionCard = (
	detail: { stage: string },
	lane: LaneId | undefined,
) =>
	lane === LaneId.NeedsYou ||
	lane === LaneId.Review ||
	kanbanColumnOf(detail) === Column.NeedsHuman;
