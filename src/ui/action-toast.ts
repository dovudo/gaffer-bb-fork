import type { StopTarget } from "./types-layout.js";

// The short success toast of a person's action on one task: names the task and what happened. An unknown
// flow action says its own label was done.
const DONE: Readonly<Record<string, (key: string) => string>> = {
	approve: (key) => `${key} approved; merging into main`,
	adopt: (key) => `${key}: branch taken as it is; merging into main`,
	accept: (key) => `${key} accepted as done`,
	markMerged: (key) => `${key} marked as merged`,
	cancel: (key) => `${key} cancelled`,
	stop: (key) => `${key} stopped; it waits in To start`,
	backlog: (key) => `${key} moved to the backlog`,
	retry: (key) => `${key} starts again from scratch`,
	rebuild: (key) => `${key} rebuilds from main with context`,
	resolveConflicts: (key) => `${key}: resolving the merge conflicts`,
	rework: (key) => `${key} sent back to the agent with your changes`,
	reworkPr: (key) => `${key} sent back to the agent with your changes`,
	answer: (key) => `Answer sent; ${key} continues`,
	revert: (key) => `Revert of ${key} queued`,
	cancelRevert: (key) => `Revert of ${key} cancelled`,
	release: (key) => `${key} released`,
	delete: (key) => `${key} deleted`,
	continueBudget: (key) => `${key} continues under the new budget`,
	wakeNow: (key) => `${key}: checking now`,
	checkPr: (key) => `${key}: checking the PR now`,
	start: (key) => `${key} started`,
	restart: (key) => `${key} starts again`,
	reopen: (key) => `${key} is back in work`,
	plan: (key) => `${key} queued`,
	aiRetry: (key) => `${key}: AI review runs again`,
	evalRetry: (key) => `${key}: evaluation runs again`,
	gateRetry: (key) => `${key}: approval decision runs again`,
	mergeRetry: (key) => `${key}: merge runs again`,
	prRetry: (key) => `${key}: opening the PR again`,
	toReview: (key) => `${key} waits for your review`,
	toHuman: (key) => `${key} handed to you`,
	decompose: (key) => `${key}: planning started`,
	replan: (key) => `${key}: planning again`,
	rewritePlan: (key) => `${key}: the plan is being rewritten`,
	approvePlan: (key) => `${key}: plan approved`,
	approvePlanStart: (key) => `${key}: plan approved, tasks start`,
	epicDone: (key) => `${key} closed as done`,
};

export const actionToast = (effect: string, key: string, label?: string) => {
	const known = DONE[effect];

	if (known) {
		return known(key);
	}

	return `${key}: ${label ?? effect} — done`;
};

const STOP_EFFECT: Readonly<Record<StopTarget, string>> = {
	todo: "stop",
	backlog: "backlog",
	canceled: "cancel",
};

// A stop menu choice's toast: Stop, Back to backlog or Cancel.
export const stopToast = (to: StopTarget, key: string) =>
	actionToast(STOP_EFFECT[to], key);

// A move by drag or the status menu, and its undo.
export const moveToast = (key: string, columnTitle: string) =>
	`${key} moved to ${columnTitle}`;

export const movedBackToast = (key: string, columnTitle: string) =>
	`${key} is back in ${columnTitle}`;

export const statusSetToast = (key: string, status: string) =>
	`${key} set to ${status}`;
