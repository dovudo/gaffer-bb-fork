import { planRecord } from "../plan/index.js";
import type { Store, Task } from "../store/index.js";
import type { GoalChild } from "./types.js";

// The tasks of a goal in number order, as its pull request's checklist lists them.
export const goalChildren = (
	store: Pick<Store, "listTasks">,
	goal: Pick<Task, "id" | "projectId">,
): GoalChild[] =>
	store
		.listTasks({ projectId: goal.projectId })
		.filter((task) => task.parentTaskId === goal.id)
		.sort((a, b) => a.number - b.number)
		.map((task) => ({ key: task.key, title: task.title, stage: task.stage }));

// The goal's own words: what the owner wrote for the planner, else the task's description.
export const goalText = (
	store: Pick<Store, "getPlanData">,
	goal: Pick<Task, "id" | "description">,
): string => {
	const data = store.getPlanData(goal.id);

	try {
		return data === undefined
			? goal.description
			: planRecord.parse(JSON.parse(data)).goal;
	} catch {
		return goal.description;
	}
};
