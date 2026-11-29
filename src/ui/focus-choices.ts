// The question and the options of the Focus decision card (ADR 0093), read from what the panel already offers:
// a recommending row of «Принять все рекомендации» (ADR 0074), a Review task's two answers (ADR 0082), else the
// decision card's own brief. Running an option stays with the path each came from.
import type { LayoutAction } from "../board/ui.js";
import type { AcceptOption, AcceptRow } from "./accept-all.js";
import { AcceptLook, needsTaskPanel } from "./accept-look.js";
import { LOOK_REASON } from "./accept-reason.js";
import { type DecisionBrief, OptionRun } from "./decision-types.js";

// `confirm`: takes a second press, with `outcome` said again; `open`: only the task panel runs it; `text`: it
// goes with the owner's instruction.
export type FocusChoice = {
	label: string;
	outcome: string;
	confirm: boolean;
	open: boolean;
	text: boolean;
};

export type FocusAsk = {
	question: string;
	choices: FocusChoice[];
	recommended: number | null;
	why: string | null;
};

// Why an option the owner picks by hand takes a second press: the stop's gate, then the option's own harm or
// confirm; null when one press runs it.
const pressLook = (row: AcceptRow, option: AcceptOption) =>
	row.gate ?? option.harm ?? (option.confirm ? AcceptLook.Confirm : null);

export const acceptAsk = (row: AcceptRow, why: string | null): FocusAsk => ({
	question: row.question,
	choices: row.options.map((option) => {
		const look = option.open ? null : pressLook(row, option);

		return {
			label: option.label,
			outcome: look ? LOOK_REASON[look] : option.outcome,
			confirm: look !== null,
			open: option.open,
			text: option.text,
		};
	}),
	recommended: row.recommended,
	why,
});

export const briefAsk = (
	brief: DecisionBrief,
	actions: readonly LayoutAction[],
): FocusAsk => {
	const index = brief.options.findIndex(
		(option) => option.id === brief.recommendedId,
	);

	return {
		question: brief.question,
		choices: brief.options.map((option) => ({
			label: option.label,
			outcome: option.consequence,
			confirm: option.confirm,
			open:
				option.run === OptionRun.Effect &&
				needsTaskPanel(actions, option.effect),
			text: option.run === OptionRun.Effect && option.needsText,
		})),
		recommended: index === -1 ? null : index,
		why: brief.why,
	};
};
