// What the decision card of a stop says happened: needsYouAsk's fixed English explanations in Russian; a raw reason
// (the agent's or gaffer's words) stays as is.
import { AskKind, type NeedsYouAsk } from "./needs-you-ask.js";

const WHY: Readonly<Partial<Record<AskKind, string>>> = {
	[AskKind.Outage]: "Сбой связи или сервиса, а не проблема задачи.",
	[AskKind.Question]: "Агенту нужен ваш ответ, чтобы продолжить.",
	[AskKind.Checks]:
		"Проверки падали на каждой попытке; вывод — в «Подробностях».",
};

// Without a recorded reason needsYouAsk falls back to an English line; the card says it in Russian.
const NO_REASON: Partial<Record<AskKind, string>> = {
	[AskKind.Conflict]: "Слияние конфликтует с основной веткой.",
};
export const REASON_NOT_RECORDED = "Причина остановки не записана.";

export const whyOf = (ask: NeedsYouAsk, reason: string) =>
	WHY[ask.kind] ??
	(reason.trim() === ""
		? (NO_REASON[ask.kind] ?? REASON_NOT_RECORDED)
		: ask.why);
