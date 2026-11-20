import { Stage, type Store } from "../store/index.js";
import { branchNameProblem } from "./branch-name.js";
import { emptyState, readGoal, readPrStatus } from "./record.js";

type SetStore = Pick<
	Store,
	| "getTaskByKey"
	| "getPlanData"
	| "getGoalBranch"
	| "putGoalBranch"
	| "getPrStatus"
>;

// The owner names the goal's branch (ADR 0075): an existing branch is adopted, a new one is made from the
// project's base by the next task that starts. Returns the refusal in words, or null.
export const setGoalBranch = (
	store: SetStore,
	goalKey: string,
	branch: string,
	at: number,
): string | null => {
	const goal = store.getTaskByKey(goalKey);

	if (!goal || store.getPlanData(goal.id) === undefined) {
		return `${goalKey} is not a goal`;
	}

	if (goal.stage === Stage.Done || goal.stage === Stage.Canceled) {
		return `goal ${goalKey} is closed`;
	}

	const problem = branchNameProblem(branch);

	if (problem) {
		return problem;
	}

	const known = readGoal(store, goal.id);

	if (known?.branch === branch) {
		return null;
	}

	const status = readPrStatus(store, goal.id);

	if (known?.state.pr && status?.state === "OPEN") {
		return `goal ${goalKey} already has an open pull request #${known.state.pr.number} from ${known.branch}; close it on GitHub first`;
	}

	const state = { ...emptyState(), repoPath: known?.state.repoPath ?? null };

	store.putGoalBranch(goal.id, branch, true, JSON.stringify(state), at);

	return null;
};
