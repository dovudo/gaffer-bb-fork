import { GoalDelivery, type Settings } from "../settings/index.js";
import type { Store, Task } from "../store/index.js";
import { goalBranchName } from "./branch-name.js";
import { emptyState } from "./record.js";

// At plan approval a goal of a project with goalDelivery pr gets its branch name (ADR 0075); a goal whose owner
// already named one keeps it, and a local project names none. The branch itself is made by the first task.
export const nameGoalBranch = (
	store: Pick<Store, "getGoalBranch" | "putGoalBranch">,
	goal: Pick<Task, "id" | "key" | "title">,
	settings: Pick<Settings, "goalDelivery">,
	at: number,
): string | null => {
	const known = store.getGoalBranch(goal.id);

	if (known) {
		return known.branch;
	}

	if (settings.goalDelivery !== GoalDelivery.Pr) {
		return null;
	}

	const branch = goalBranchName(goal.title, goal.key);

	store.putGoalBranch(goal.id, branch, false, JSON.stringify(emptyState()), at);

	return branch;
};
