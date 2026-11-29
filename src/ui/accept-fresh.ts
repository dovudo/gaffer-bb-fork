// Right before «Принять все рекомендации» runs a task's option it reads the task again (ADR 0090): the option
// goes only while the task is at the stop the dialog showed, with the same question and recommendation.
import type { BriefView } from "../board/schema-brief.js";
import { readyBrief } from "./decision-owner.js";

type Stop = { stage: string; brief?: BriefView | null | undefined };

export const CHANGED_SINCE =
	"Задача изменилась после разбора; ничего не применено. Откройте задачу.";

const pickOf = (stop: Stop) => {
	const brief = readyBrief(stop.brief);
	const option = brief?.options[brief.recommended];

	return brief && option
		? `${stop.stage}\n${brief.question}\n${option.action}\n${option.label}`
		: null;
};

export const sameStop = (shown: Stop, now: Stop) => {
	const before = pickOf(shown);

	return before !== null && before === pickOf(now);
};
