// Which rows of «Принять все рекомендации» the owner should look at himself, and which option the dialog can run
// at all: it runs the card's «Ответить» without the task panel open (detachedActions), so an action that needs
// that panel is never sent in bulk (ADR 0090).
import type { LayoutAction } from "../board/ui.js";

export enum AcceptLook {
	// The option merges, closes or throws work away: the card asks a second press («проверьте сами»).
	Confirm = "confirm",
	// The token budget stopped the task (ADR 0070): spending more is the owner's call.
	Budget = "budget",
	// A goal with tasks under it (ADR 0075): its merge is the owner's.
	Goal = "goal",
	// Only the task panel runs it: «Откройте задачу».
	Open = "open",
	// The option merges, closes or cancels the task, stops its agent, reaches outside, or destroys work
	// (accept-harm.ts).
	Merge = "merge",
	Close = "close",
	Stop = "stop",
	Outward = "outward",
	Destroy = "destroy",
	// The option sends the agent a text the brief did not write: only the owner can.
	Text = "text",
	// The brief itself says the task is stale.
	Stale = "stale",
	// No ready recommendation for the current stop, or the card could not be read.
	None = "none",
	Unread = "unread",
}

export type AcceptGate = AcceptLook.Budget | AcceptLook.Goal;

// The built-in actions the card's stageEffect (app/detail/banner/submit-decision.ts) runs through their own board
// RPC with nothing but the task; any other built-in one (plan, start, revert, reopen…) needs the task panel.
export const RUNS_DETACHED: ReadonlySet<string> = new Set([
	"approve",
	"rework",
	"rebuild",
	"retry",
	"cancel",
	"adopt",
	"investigate",
	"markMerged",
	"stop",
	"backlog",
]);

// Only the task panel runs the action: it is no longer the stage's, or it is a built-in one off RUNS_DETACHED.
export const needsTaskPanel = (
	actions: readonly LayoutAction[],
	effect: string,
) => {
	const action = actions.find((item) => item.effect === effect);

	return !action || (action.builtIn && !RUNS_DETACHED.has(effect));
};

// The stop's own gate, whatever the option: the budget stopped it, or it is a goal.
export const gateOf = (detail: {
	tokenUsage?: { stoppedByBudget: boolean } | undefined;
	children: readonly unknown[];
}): AcceptGate | null => {
	if (detail.tokenUsage?.stoppedByBudget) {
		return AcceptLook.Budget;
	}

	return detail.children.length > 0 ? AcceptLook.Goal : null;
};
