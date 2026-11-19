import type { Column } from "../board/ui.js";
import type { ConfirmCopy } from "./confirm-copy.js";
import { stopLoss } from "./stop.js";
import type { StopChoice } from "./types-layout.js";

const WHERE: Readonly<Record<StopChoice["to"], string>> = {
	todo: "The task waits in To start until you start it again.",
	backlog: "The task moves to the backlog.",
	canceled: "The task is cancelled; you can reopen it later.",
};

// The stop menu's confirmation: what the stop loses in `column`, and where the task ends up.
export const stopCopy = (choice: StopChoice, column: Column): ConfirmCopy => ({
	sentence: [stopLoss(column), WHERE[choice.to]].filter(Boolean).join(" "),
	confirm: choice.label,
	dismiss: choice.to === "canceled" ? "Keep task" : "Cancel",
	destructive: choice.to === "canceled",
});

export const releaseCopy: ConfirmCopy = {
	sentence:
		"Gaffer stops the run, retires its thread link and lets go of the ledger row. The status stays.",
	confirm: "Release task",
	dismiss: "Cancel",
	destructive: false,
};

// `refused`: the last delete was refused, so the button offers "Delete anyway".
export const deleteCopy = (refused: boolean): ConfirmCopy => ({
	sentence:
		"The task, its comments, events, labels, relations and attachments are removed for good.",
	confirm: refused ? "Delete anyway" : "Delete task",
	dismiss: "Cancel",
	destructive: true,
});

export const setStatusCopy = (status: string): ConfirmCopy => ({
	sentence: `Gaffer stops the run and releases the ledger row first, then sets the status to ${status}.`,
	confirm: "Set status",
	dismiss: "Cancel",
	destructive: false,
});

// A merged task's revert: the range it undoes and where the commit goes.
export const revertCopy = (range: {
	base: string;
	tip: string;
}): ConfirmCopy => ({
	sentence: `A revert commit for ${range.base.slice(0, 12)}..${range.tip.slice(0, 12)} is pushed to the base branch.`,
	confirm: "Revert merge",
	dismiss: "Cancel",
	destructive: true,
});
