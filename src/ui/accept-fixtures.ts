// Examples for bulk decisions in the kanban review and needs_human stages.
import { Tone } from "../board/ui.js";
import { action } from "./decision-fixtures.js";
import type { OwnerBrief, OwnerOption } from "./decision-owner.js";

const builtIn = (effect: string, tone = Tone.Secondary) =>
	action(effect, { builtIn: true, tone });

export const KANBAN_REVIEW = [
	builtIn("approve", Tone.Primary),
	builtIn("rework"),
	builtIn("rebuild"),
	builtIn("stop"),
	builtIn("backlog"),
	builtIn("cancel", Tone.Destructive),
];

export const KANBAN_PARKED = [
	builtIn("retry"),
	builtIn("rebuild"),
	builtIn("adopt"),
	builtIn("markMerged"),
	builtIn("investigate"),
	builtIn("cancel", Tone.Destructive),
];

const option = (
	label: string,
	outcome: string,
	actionId: string,
): OwnerOption => ({ label, outcome, action: actionId, message: "" });

export const ownerBrief = (
	question: string,
	options: OwnerOption[],
	recommended = 0,
): OwnerBrief => ({
	goal: "Цель",
	now: "Сейчас.",
	question,
	options,
	recommended,
	why: "Так быстрее всего.",
	verified: "",
	details: "",
	stale: false,
	staleReason: "",
	rule: null,
	appliedRule: null,
});

// The brief was written while the briefer thought a built-in rework takes no text: its message is empty.
export const TPG2 = ownerBrief(
	"Принять сделанную защиту от дублей или потребовать доработки остальных пунктов?",
	[
		option(
			"Доработать недостающие проверки",
			"Вы пишете агенту, что добавить: тесты сбоев отправки и итоговой проверки получателей; стенд всё равно недоступен.",
			"rework",
		),
		option("Принять как есть", "Ветка уйдёт в основную.", "approve"),
	],
);

export const TPG3 = ownerBrief("Как продолжить после сбоя проверки?", [
	option(
		"Пересобрать с контекстом",
		"Новый раунд с чистой копии и историей задачи.",
		"rebuild",
	),
	option(
		"Разобраться в причине",
		"Отдельный агент напишет отчёт.",
		"investigate",
	),
]);

export const TPG4 = ownerBrief(
	"Как поступить с готовой веткой, которую система не может слить сама?",
	[
		option(
			"Выяснить причину отказа слияния",
			"Отдельный агент найдёт, как довести ветку до основной, и напишет отчёт. Ничего не вливается.",
			"investigate",
		),
		option("Отметить как слитую", "Задача закроется.", "markMerged"),
	],
);
