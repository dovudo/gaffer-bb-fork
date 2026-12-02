// What a choice of a Hermes task's Focus card runs (ADR 0094): option `decision` of Hermes' first decision, its
// proposed message, the owner's own reply, or one of the card's "⋯" acts.
import { HermesAct } from "../hermes/act-types.js";
import type { FocusChoice } from "./focus-choices.js";
import { HERMES_MENU } from "./hermes-menu-items.js";

export type HermesPick =
	| { decision: number }
	| { send: true }
	| { reply: true }
	| { act: HermesAct };

export type HermesEntry = { pick: HermesPick; choice: FocusChoice };

export const HERMES_SEND: HermesEntry = {
	pick: { send: true },
	choice: {
		label: "Отправить предложенное",
		outcome: "Hermes получит сообщение, которое он сам предложил.",
		confirm: false,
		open: false,
		text: false,
	},
};

export const HERMES_REPLY: HermesEntry = {
	pick: { reply: true },
	choice: {
		label: "Ответить",
		outcome: "Твой ответ уйдёт в сессию Hermes.",
		confirm: false,
		open: false,
		text: true,
	},
};

// Opening the session is a page's move, not a decision: it is left out.
export const HERMES_ACTS: readonly HermesEntry[] = HERMES_MENU.filter(
	(item) => item.act !== HermesAct.Open,
).map((item) => ({
	pick: { act: item.act },
	choice: {
		label: item.label,
		outcome: item.consequence,
		confirm: item.confirm,
		open: false,
		text: false,
	},
}));
