import { z } from "zod";
import {
	goalBudgetSetting,
	goalState,
	goalTotal,
	nearLimit,
} from "../goal-budget/index.js";
import type { Task } from "../store/index.js";
import { limitOf, taskTokens } from "../usage/index.js";
import type { CoreTask } from "./engine-tasks.js";
import { projectBudget } from "./token-fields.js";
import type { BoardPorts } from "./types.js";

// A goal's spend on its card and panel (ADR 0076): its tasks' tokens, how many are at 80% of their budget or
// more, and the goal's budget now (null: none).
export const goalSpendView = z.object({
	total: z.number(),
	nearLimit: z.number(),
	budget: z.number().nullable(),
});

export type GoalSpendView = z.infer<typeof goalSpendView>;

export const goalSpendOf = (
	ports: BoardPorts,
	goal: Task,
	children: readonly Task[],
	coreOf: (taskId: string) => CoreTask | undefined,
): { goalSpend?: GoalSpendView } => {
	if (children.length === 0) {
		return {};
	}

	const { store } = ports;
	const near = children.filter((child) =>
		nearLimit(
			taskTokens(store, child.id),
			limitOf(
				coreOf(child.id)?.data.tokenLimit,
				projectBudget(ports, child.projectId),
			),
		),
	).length;
	const budget =
		goalState(store, goal)?.limit ?? goalBudgetSetting(store, goal.projectId);

	return {
		goalSpend: {
			total: goalTotal(store, children),
			nearLimit: near,
			budget,
		},
	};
};
