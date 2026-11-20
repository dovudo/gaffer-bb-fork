import type { Task } from "../store/index.js";
import { taskTokens } from "../usage/index.js";
import type { GoalStore } from "./types.js";

// A task at this share of its own budget gets the warning and the amber chip (ADR 0076).
export const NEAR_SHARE = 0.8;

export const nearLimit = (used: number, limit: number | null) =>
	limit !== null && used >= limit * NEAR_SHARE;

// The goal's tasks: the tasks whose parent it is, in its project.
export const goalTasks = (store: Pick<GoalStore, "listTasks">, goal: Task) =>
	store
		.listTasks({ projectId: goal.projectId })
		.filter((task) => task.parentTaskId === goal.id);

// The tokens of the goal's tasks, as each task's Tokens section counts them.
export const goalTotal = (
	store: Pick<GoalStore, "listTaskThreads">,
	tasks: readonly Task[],
) => tasks.reduce((sum, task) => sum + taskTokens(store, task.id), 0);

// The project's goal budget, else null; unset or invalid settings have none.
export const goalBudgetSetting = (
	store: Pick<GoalStore, "getSettings" | "settingsConfigured">,
	projectId: string,
): number | null => {
	try {
		return store.settingsConfigured(projectId)
			? store.getSettings(projectId).goalTokenBudget
			: null;
	} catch {
		return null;
	}
};
