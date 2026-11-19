// The decision card of a parked task whose stop is not a queued question: needsYouAsk read in Russian.
import { clipLine } from "./decision-happened.js";
import { splitActions } from "./decision-options.js";
import { outageQuestion, retriesUsedUp } from "./decision-retry.js";
import {
	AnswerTo,
	type BriefInput,
	BriefKind,
	type DecisionBrief,
} from "./decision-types.js";
import {
	AskKind,
	type NeedsYouAsk,
	needsYouAsk,
	outageRetry,
} from "./needs-you-ask.js";

const STEP: Readonly<Record<string, string>> = {
	"AI review": "AI-ревью",
	evaluation: "Оценка",
	work: "Работа агента",
	checks: "Проверки",
};

const QUESTION: Readonly<Record<AskKind, string>> = {
	[AskKind.Outage]: "",
	[AskKind.Question]: "",
	[AskKind.Checks]:
		"Проверки проекта всё ещё падают. Дать агенту ещё один раунд?",
	[AskKind.Findings]:
		"AI-ревьюер всё ещё находит проблемы после последнего круга. Отправить агента исправлять?",
	[AskKind.Conflict]:
		"Основная ветка изменилась, и слияние конфликтует. Поручить агенту разрешить конфликт?",
	[AskKind.Stalled]:
		"Работа перестала продвигаться. Направить агента или начать заново?",
	[AskKind.Other]: "Gaffer остановил задачу. Запустить её снова?",
};

// Fixed English explanations of needsYouAsk in Russian; a raw reason (the agent's or gaffer's words) stays as is.
const WHY: Readonly<Partial<Record<AskKind, string>>> = {
	[AskKind.Outage]: "Сбой связи или сервиса, а не проблема задачи.",
	[AskKind.Question]: "Агенту нужен ваш ответ, чтобы продолжить.",
	[AskKind.Checks]:
		"Проверки падали на каждой попытке; вывод — в «Подробностях».",
};

const questionOf = (ask: NeedsYouAsk, reason: string) => {
	const step = STEP[outageRetry(reason)?.step ?? ""] ?? "Шаг";

	if (ask.kind === AskKind.Outage) {
		return outageQuestion(step, ask.autoRetry);
	}

	return ask.kind === AskKind.Question ? ask.ask : QUESTION[ask.kind];
};

export const stopBrief = (input: BriefInput): DecisionBrief => {
	const reason = input.reason ?? "";
	const effects = input.actions.map((action) => action.effect);
	const ask = needsYouAsk({
		reason,
		actions: effects,
		conflict: input.conflict,
		autoRetry: input.retry ?? null,
	});
	const outage = ask.kind === AskKind.Outage;
	const answers = ask.answer ? ["answer"] : [];
	const picked = outage ? [...ask.primary, "toReview"] : ask.primary;
	const split = splitActions(input.actions, {
		picked,
		hidden: answers,
		later: !outage,
		openQuestion: false,
	});

	return {
		kind: outage ? BriefKind.Outage : BriefKind.Stop,
		label:
			outage && !retriesUsedUp(ask.autoRetry)
				? "Gaffer повторяет сам"
				: "Нужно ваше решение",
		blocking: null,
		askedAt: null,
		happened: (WHY[ask.kind] ?? ask.why)
			.split("\n")
			.slice(0, 2)
			.map((line) => clipLine(line)),
		question: questionOf(ask, reason),
		...split,
		recommendedId: outage ? (split.options[0]?.id ?? null) : null,
		why: null,
		freeText: ask.answer,
		answer: ask.answer ? { to: AnswerTo.Effect, effect: "answer" } : null,
		folded: { reason: input.reason },
		conflict: ask.kind === AskKind.Conflict,
		retry: ask.autoRetry,
	};
};
