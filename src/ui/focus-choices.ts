// The question and the options of the Focus decision card (ADR 0091), read from what the panel already offers:
// a recommending row of «Принять все рекомендации» (ADR 0074), a Review task's two answers (ADR 0082), else the
// decision card's own brief. Running an option stays with the path each came from.
import type { LayoutAction } from "../board/ui.js";
import { type AcceptRow, lookOf } from "./accept-all.js";
import { AcceptLook, LOOK_REASON, needsTaskPanel } from "./accept-look.js";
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

export const acceptAsk = (row: AcceptRow, why: string | null): FocusAsk => ({
	question: row.question,
	choices: row.options.map((option, index) => {
		const look = lookOf(row, index);

		return {
			label: option.label,
			outcome:
				look && look !== AcceptLook.Open ? LOOK_REASON[look] : option.outcome,
			confirm: look !== null && look !== AcceptLook.Open,
			open: look === AcceptLook.Open,
			text: false,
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
