import { base, offers, REWORK } from "./decision-common.js";
import { happenedOf } from "./decision-happened.js";
import { isDecision, splitActions } from "./decision-options.js";
import {
	AnswerTo,
	type BriefInput,
	BriefKind,
	type DecisionBrief,
} from "./decision-types.js";

// An attention stage with no question: take the result, with the stage's own decisions; own text is a change request.
export const resultBrief = (input: BriefInput): DecisionBrief => {
	const own = offers(input, REWORK) ? REWORK : null;
	const split = splitActions(input.actions, {
		picked: input.actions
			.filter((action) => isDecision(action) && action.effect !== own)
			.map((action) => action.effect),
		hidden: own ? [own] : [],
		later: true,
		openQuestion: false,
	});
	const closing = split.options.some((option) =>
		/^(accept|approve|approvePlan|epicDone)/.test(option.id),
	);

	return {
		...base(input),
		kind: BriefKind.Result,
		label: "Нужно ваше решение",
		blocking: null,
		askedAt: null,
		happened: happenedOf(input.comments),
		question: closing ? "Принять результат?" : "Что делать с задачей дальше?",
		...split,
		freeText: own !== null,
		answer: own ? { to: AnswerTo.Effect, effect: own } : null,
	};
};
