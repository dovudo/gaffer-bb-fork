import {
	REFERENCE_PRESET,
	type Store,
	type TaskThread,
} from "../store/index.js";
import type { Threads } from "../threads/index.js";

// Token use of a task (ADR 0044): the threads Gaffer launched for it (builder, reviewer, investigate).
// A reference thread is the user's own imported session and is never counted.
export const countedThreads = (threads: readonly TaskThread[]) =>
	threads.filter((thread) => thread.presetName !== REFERENCE_PRESET);

export const taskTokens = (
	store: Pick<Store, "listTaskThreads">,
	taskId: string,
): number =>
	countedThreads(store.listTaskThreads(taskId)).reduce(
		(sum, thread) => sum + (thread.tokens ?? 0),
		0,
	);

// Reads the thread's running total from bb and keeps it if it is larger than what is stored. Safe to repeat:
// the same report, a replayed step or a late event changes nothing. Returns whether the count grew.
// A reference or unknown thread, or bb reporting nothing, records nothing.
export const recordTokens = async (
	deps: {
		agents: Pick<Threads, "tokens">;
		store: Pick<Store, "getThread" | "recordThreadTokens">;
	},
	threadId: string,
): Promise<boolean> => {
	const link = deps.store.getThread(threadId);

	if (!link || link.presetName === REFERENCE_PRESET) {
		return false;
	}

	const total = await deps.agents.tokens(threadId).catch(() => null);

	if (total === null || !Number.isInteger(total) || total < 0) {
		return false;
	}

	return deps.store.recordThreadTokens(threadId, total);
};

// A task's own limit (set by "continue with a new limit") wins over the project's.
export const limitOf = (
	taskLimit: number | null | undefined,
	projectBudget: number | null,
): number | null => taskLimit ?? projectBudget;

// "Raise the budget and continue" (ADR 0070): half again above what the task used or was allowed, whichever is
// more. src/ui/budget-option.ts shows the same number on the decision card.
export const raisedLimit = (used: number, limit: number | null): number =>
	Math.ceil(Math.max(used, limit ?? 0) * 1.5);

export const overBudget = (used: number, limit: number | null): boolean =>
	limit !== null && used > limit;

export const budgetReason = (used: number, limit: number) =>
	`Token budget exceeded: ${used} of ${limit}`;

// What one builder round of the evaluator loop may use (ADR 0052): a third of the task's limit; without any limit
// the project's `roundTokenLimit`.
export const roundLimitOf = (
	taskLimit: number | null | undefined,
	projectBudget: number | null,
	roundTokenLimit: number,
): number => {
	const limit = limitOf(taskLimit, projectBudget);

	return limit === null ? roundTokenLimit : Math.max(1, Math.floor(limit / 3));
};
