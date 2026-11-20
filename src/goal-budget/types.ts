import type { Store } from "../store/index.js";

// What the goal budget reads of the store (ADR 0076).
export type GoalStore = Pick<
	Store,
	| "listTasks"
	| "listTaskThreads"
	| "getSettings"
	| "settingsConfigured"
	| "listOwnerQuestions"
>;

// A goal's spend as its card and panel show it: the tokens of its tasks, how many of them used 80% of their own
// budget or more, and the goal's budget now (null: none).
export type GoalSpend = {
	total: number;
	nearLimit: number;
	budget: number | null;
};

// The goal budget's state: what applies now (the setting, raised by the owner's answers), whether the owner was
// already asked about this limit and whether the answer was to stop.
export type GoalLimit = { limit: number; asked: boolean; stopped: boolean };
