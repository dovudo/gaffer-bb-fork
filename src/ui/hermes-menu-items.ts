// "⋯" of a Hermes card (ADR 0071): open the session, have Hermes re-check, put it off or close it as Hermes' own
// buttons do. The task panel's menu and the Focus card (ADR 0094) offer the same list.
import { HermesAct } from "../hermes/act-types.js";
import { HermesMode } from "./hermes-mode.js";

export type HermesMenuItem = {
	act: HermesAct;
	label: string;
	consequence: string;
	// Closes the task: takes a second press.
	confirm: boolean;
};

export const HERMES_MENU: readonly HermesMenuItem[] = [
	{
		act: HermesAct.Open,
		label: "Открыть сессию Hermes",
		consequence: "Чат этой сессии откроется в BB.",
		confirm: false,
	},
	{
		act: HermesAct.Recheck,
		label: "Перепроверить",
		consequence: "Hermes заново разберёт эту задачу; карточка обновится сама.",
		confirm: false,
	},
	{
		act: HermesAct.Snooze,
		label: "Отложить на 12 ч",
		consequence: "Карточка уйдёт из «Нужны вы» и вернётся через 12 часов.",
		confirm: false,
	},
	{
		act: HermesAct.Dismiss,
		label: "Не нужно",
		consequence: "Задача закроется в Hermes и в Gaffer как ненужная.",
		confirm: true,
	},
	{
		act: HermesAct.Done,
		label: "Сделано",
		consequence: "Задача закроется в Hermes и в Gaffer как сделанная.",
		confirm: true,
	},
];

// The card's question when it is not Hermes' own decision.
export const HERMES_QUESTION: Partial<Record<HermesMode, string>> = {
	[HermesMode.Write]: "Что ответить Hermes?",
	[HermesMode.Wait]: "Ждём ответа Hermes; карточка обновится сама.",
	[HermesMode.Check]: "Проверьте ответ: закрыть или ответить ещё?",
	[HermesMode.Closed]: "Задача не ждёт вас.",
};
