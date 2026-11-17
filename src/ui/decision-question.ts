import { ANSWER, base, offers, REWORK } from "./decision-common.js";
import { happenedOf } from "./decision-happened.js";
import { splitActions } from "./decision-options.js";
import {
	AnswerTo,
	type BriefInput,
	BriefKind,
	type BriefQuestion,
	type DecisionBrief,
} from "./decision-types.js";

// Answering stores the answer; a parked task resumes through its `answer` action, a task in an attention stage
// needs a new round to read it, so `rework` runs after the answer when it only waits for the next round.
export const questionBrief = (
	input: BriefInput,
	question: BriefQuestion,
): DecisionBrief => {
	const next = !input.parked && offers(input, REWORK) ? REWORK : null;
	const split = splitActions(input.actions, {
		picked: [],
		hidden: [ANSWER, ...(next ? [next] : [])],
		later: true,
		openQuestion: true,
	});
	const happened = happenedOf(input.comments);

	return {
		...base(input),
		kind: BriefKind.Question,
		label: question.blocking ? "Нужен ваш ответ" : "Нужно ваше решение",
		blocking: question.blocking,
		askedAt: question.askedAt,
		happened:
			happened.length > 0 || !input.parked
				? happened
				: ["Агенту нужен ваш ответ, чтобы продолжить."],
		question: question.question,
		...split,
		freeText: true,
		answer: { to: AnswerTo.Question, questionId: question.id, next },
	};
};
