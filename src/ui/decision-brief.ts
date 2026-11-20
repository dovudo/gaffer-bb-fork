// What the decision card asks, in this order: an open blocking owner question; the stop of a parked task; an open
// non-blocking question of a task in an attention stage (check, review); else whether to take the result.
import { questionBrief } from "./decision-question.js";
import { resultBrief } from "./decision-result.js";
import { stopBrief } from "./decision-stop.js";
import type {
	BriefInput,
	BriefQuestion,
	DecisionBrief,
} from "./decision-types.js";
import { fallbackReviewNote } from "./reviewer-notice.js";

// Oldest first, like the Questions section.
const openOf = (questions: readonly BriefQuestion[]) =>
	questions
		.filter((item) => item.answer === null)
		.sort((a, b) => a.askedAt - b.askedAt || a.id - b.id);

const pick = (input: BriefInput): DecisionBrief => {
	const open = openOf(input.questions);
	const blocking = open.find((item) => item.blocking);

	if (blocking) {
		return questionBrief(input, blocking);
	}

	if (input.parked) {
		return stopBrief(input);
	}

	const loose = open[0];

	return loose ? questionBrief(input, loose) : resultBrief(input);
};

// A review by the fallback reviewer is said in the folded facts only, never above the fold (ADR 0076).
export const decisionBrief = (input: BriefInput): DecisionBrief => {
	const brief = pick(input);

	return {
		...brief,
		folded: { ...brief.folded, reviewer: fallbackReviewNote(input.comments) },
	};
};
