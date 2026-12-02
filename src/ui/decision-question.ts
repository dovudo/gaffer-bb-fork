import { ANSWER, base, offers, REWORK } from "./decision-common.js";
import { clipLine, firstSentences, happenedOf } from "./decision-happened.js";
import { MAX_OPTIONS, splitActions } from "./decision-options.js";
import {
	AnswerTo,
	type BriefInput,
	BriefKind,
	type BriefOption,
	type BriefQuestion,
	type DecisionBrief,
	OptionRun,
} from "./decision-types.js";

// The asker's own options (ADR 0068): choosing one answers "Выбран вариант: <label>".
const choicesOf = (question: BriefQuestion): BriefOption[] =>
	(question.options ?? []).slice(0, MAX_OPTIONS).map((item, index) => ({
		id: `choice-${index}`,
		label: clipLine(item.label, 120),
		consequence: clipLine(item.consequence, 300),
		full: {
			label: clipLine(item.label, Number.POSITIVE_INFINITY),
			consequence: clipLine(item.consequence, Number.POSITIVE_INFINITY),
		},
		confirm: false,
		run: OptionRun.Choice,
	}));

const recommendedOf = (question: BriefQuestion, options: BriefOption[]) => {
	const index = question.recommended ?? -1;

	return options[index]?.id ?? null;
};

// What happened: the asker's context first, else the agent's newest result.
const happenedFor = (input: BriefInput, question: BriefQuestion) => {
	const context = question.context ? firstSentences(question.context) : [];
	const happened = context.length > 0 ? context : happenedOf(input.comments);

	return happened.length > 0 || !input.parked
		? happened
		: ["Агенту нужен ваш ответ, чтобы продолжить."];
};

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
	const options = choicesOf(question);
	const recommendedId = recommendedOf(question, options);

	return {
		...base(input),
		kind: BriefKind.Question,
		label: question.blocking ? "Нужен ваш ответ" : "Нужно ваше решение",
		blocking: question.blocking,
		askedAt: question.askedAt,
		happened: happenedFor(input, question),
		question: question.question,
		...split,
		options,
		recommendedId,
		why: recommendedId ? (question.why ?? null) : null,
		freeText: true,
		answer: { to: AnswerTo.Question, questionId: question.id, next },
	};
};
