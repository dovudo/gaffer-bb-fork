// What Gaffer always asks the owner about, whatever rule they wrote (ADR 0077). The one place the list lives: the
// rule runner (src/rules/) refuses these, and the card offers no rule for them.
import { actionNeedsConfirm, flowNeedsConfirm } from "./confirm.js";

export const HARD_ACTIONS: ReadonlySet<string> = new Set([
	// Accepting or merging work, including work whose checks or review failed.
	"approve",
	"accept",
	"adopt",
	"markMerged",
	"merge",
	"mergeRetry",
	"epicDone",
	"approvePlan",
	"approvePlanStart",
	"toReview",
	"toDone",
	// Pushing to GitHub or production.
	"openPr",
	"prRetry",
	"reworkPr",
	// Spending beyond a budget.
	"raiseBudget",
	// Deleting, canceling or throwing work away.
	"cancel",
	"revert",
	"stop",
	"backlog",
	"retry",
	"rebuild",
	"restart",
	"toDismissed",
	// Changing the task's scope or contract.
	"plan",
	"planGoal",
	"replan",
	"rewritePlan",
	"decompose",
]);

export type HardAction = {
	effect: string;
	tone: Parameters<typeof flowNeedsConfirm>[0]["tone"];
	needsComment?: boolean;
};

// An action no rule may take: on the list, or one the card asks to confirm (merges, closes, throws work away),
// or named or toned like a merge or a drop even when it takes text.
export const hardAction = (action: HardAction) =>
	HARD_ACTIONS.has(action.effect) ||
	actionNeedsConfirm(action) ||
	flowNeedsConfirm(action);

// A stop no rule may decide whatever the option: the token budget stopped the task, or it is a goal (its pull
// request merge is the owner's).
export const hardStop = (stop: { budget: boolean; goal: boolean }) =>
	stop.budget || stop.goal;
