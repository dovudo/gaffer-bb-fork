// What "Ответить и продолжить" sends for the option picked and the text typed on the decision card.
import {
	type AnswerTarget,
	AnswerTo,
	type DecisionBrief,
	OptionRun,
} from "./decision-types.js";

export enum SubmitCall {
	Answer = "answer",
	Effect = "effect",
}

export type Submission =
	| {
			call: SubmitCall.Answer;
			questionId: number;
			text: string;
			// Runs only when the answer was stored for the next round: starts that round with the answer.
			next: { effect: string; comment: string } | null;
	  }
	| { call: SubmitCall.Effect; effect: string; comment?: string };

export const choiceAnswer = (label: string, text: string) =>
	text === ""
		? `Выбран вариант: ${label}`
		: `Выбран вариант: ${label}\n${text}`;

const toTarget = (target: AnswerTarget, text: string): Submission =>
	target.to === AnswerTo.Question
		? {
				call: SubmitCall.Answer,
				questionId: target.questionId,
				text,
				next: target.next
					? {
							effect: target.next,
							comment: `Ответ на вопрос #${target.questionId}: ${text}`,
						}
					: null,
			}
		: { call: SubmitCall.Effect, effect: target.effect, comment: text };

// Null while nothing can be sent: no option and no text, or an option that needs text without it.
export const submission = (
	brief: DecisionBrief,
	selected: string | null,
	text: string,
): Submission | null => {
	const typed = text.trim();
	const option = brief.options.find((item) => item.id === selected);

	if (option?.run === OptionRun.Effect) {
		if (!option.needsText) {
			return { call: SubmitCall.Effect, effect: option.effect };
		}

		return typed === ""
			? null
			: { call: SubmitCall.Effect, effect: option.effect, comment: typed };
	}

	const answer = option ? choiceAnswer(option.label, typed) : typed;

	return answer === "" || !brief.answer ? null : toTarget(brief.answer, answer);
};

// The primary button's words: a stage action is named by itself, an answer is "Ответить и продолжить".
export const submitLabel = (brief: DecisionBrief, selected: string | null) => {
	const option = brief.options.find((item) => item.id === selected);

	return option?.run === OptionRun.Effect
		? option.label
		: "Ответить и продолжить";
};

// Where the card's answer went, in the card's language; `round`: the card started the next round with it.
export const answerNote = (
	delivery: "live" | "resumed" | "next_round",
	round: boolean,
) => {
	if (round) {
		return "Ответ сохранён; агент начинает новый раунд с ним.";
	}

	return delivery === "live"
		? "Ответ отправлен агенту в его тред."
		: delivery === "resumed"
			? "Ответ отправлен; задача продолжается."
			: "Ответ сохранён; агент прочтёт его в начале следующего раунда.";
};
