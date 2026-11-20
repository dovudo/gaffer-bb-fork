import type { Task } from "../store/index.js";
import { goalLimit } from "./question.js";
import { goalBudgetSetting, goalTasks, goalTotal } from "./spend.js";
import type { GoalLimit, GoalStore } from "./types.js";

export type GoalState = GoalLimit & { used: number; over: boolean };

// A goal with a goal budget: what its tasks used and the limit now; null without a budget or tasks.
export const goalState = (store: GoalStore, goal: Task): GoalState | null => {
	const base = goalBudgetSetting(store, goal.projectId);
	const tasks = goalTasks(store, goal);

	if (base === null || tasks.length === 0) {
		return null;
	}

	const used = goalTotal(store, tasks);
	const state = goalLimit(store.listOwnerQuestions(goal.id), base);

	return { ...state, used, over: used > state.limit };
};

// Whether a task must not start because its goal used up its budget; one reading per goal per call.
export const goalHoldOf = (
	store: GoalStore & { getTaskById: (taskId: string) => Task | undefined },
) => {
	const seen = new Map<string, boolean>();

	return (task: Pick<Task, "parentTaskId">): boolean => {
		const goalId = task.parentTaskId;

		if (!goalId) {
			return false;
		}

		if (!seen.has(goalId)) {
			const goal = store.getTaskById(goalId);

			seen.set(goalId, Boolean(goal && goalState(store, goal)?.over));
		}

		return seen.get(goalId) === true;
	};
};
