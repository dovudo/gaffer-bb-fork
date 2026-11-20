import type { Store } from "../store/index.js";
import { readGoal } from "./record.js";
import type { GoalBase } from "./types.js";

// The goal of a task when that goal has a branch; null for a task without a goal or of a goal without one
// (then the project's base is the task's base, as before ADR 0075).
export const goalBaseOf = (
	store: Pick<Store, "getTaskById" | "getGoalBranch">,
	taskId: string,
): GoalBase | null => {
	const parentId = store.getTaskById(taskId)?.parentTaskId;
	const goal = parentId ? store.getTaskById(parentId) : undefined;
	const record = goal ? readGoal(store, goal.id) : undefined;

	return goal && record
		? {
				goalId: goal.id,
				goalKey: goal.key,
				branch: record.branch,
				ownerSet: record.ownerSet,
			}
		: null;
};

// The base of a task (ADR 0075): its goal's branch, else the project's base.
export const taskBaseOf = (
	store: Pick<Store, "getTaskById" | "getGoalBranch">,
	taskId: string,
	projectBase: string,
): string => goalBaseOf(store, taskId)?.branch ?? projectBase;
