import type { LayoutAction } from "../board/ui.js";
import { actionNeedsConfirm } from "./confirm.js";
import { type BriefOption, OptionRun } from "./decision-types.js";
import { actionConsequence, actionLabel } from "./decision-words.js";

export const MAX_OPTIONS = 3;

const LATER_EFFECT = "backlog";

// Actions that only stop, park or route the task: never one of the card's options, always under "Ещё".
const HOUSEKEEPING: ReadonlySet<string> = new Set([
	"stop",
	"backlog",
	"cancel",
	"toHuman",
	"reopen",
	"plan",
	"start",
	"ask",
	"worked",
	"built",
]);

const UNANSWERED = " — открытый вопрос агента останется без ответа";

// Closes the task (accept = goto done, approve merges it).
const closes = (action: LayoutAction) =>
	action.target === "done" || action.effect === "approve";

// One stage action as a card option. With an owner question open, an action that closes the task says that the
// question stays unanswered, and asks for a second press.
export const effectOption = (
	action: LayoutAction,
	openQuestion: boolean,
): BriefOption => {
	const warn = openQuestion && closes(action);

	return {
		id: action.effect,
		label: actionLabel(action),
		consequence: actionConsequence(action) + (warn ? UNANSWERED : ""),
		confirm: actionNeedsConfirm(action) || warn,
		run: OptionRun.Effect,
		effect: action.effect,
		needsText: action.needsComment,
	};
};

export const isDecision = (action: LayoutAction) =>
	!HOUSEKEEPING.has(action.effect);

// The stage's actions split for the card: `picked` (in their order, only those offered, at most three) become
// options; backlog becomes "Решу позже" when `later`; `hidden` (what the answer box already runs) is left out;
// every other action goes under "Ещё".
export const splitActions = (
	actions: readonly LayoutAction[],
	input: {
		picked: readonly string[];
		hidden: readonly string[];
		later: boolean;
		openQuestion: boolean;
	},
) => {
	const offered = (effect: string) =>
		actions.find((action) => action.effect === effect);
	const chosen = input.picked
		.map(offered)
		.filter((action): action is LayoutAction => action !== undefined)
		.slice(0, MAX_OPTIONS);
	const later = input.later ? offered(LATER_EFFECT) : undefined;
	const rest = actions.filter(
		(action) =>
			!chosen.includes(action) &&
			action !== later &&
			!input.hidden.includes(action.effect),
	);
	const option = (action: LayoutAction) =>
		effectOption(action, input.openQuestion);

	return {
		options: chosen.map(option),
		later: later ? { ...option(later), label: "Решу позже → в бэклог" } : null,
		more: rest.map(option),
	};
};
