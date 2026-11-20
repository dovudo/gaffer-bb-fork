import { updateGoal } from "../goals/index.js";
import { baseRefOf, fetchBase } from "./base-ref.js";
import type { Ports } from "./ports.js";
import type { TaskSettings } from "./types.js";

type Goal = NonNullable<TaskSettings["goal"]>;

// Before a task of a goal starts: the goal's branch exists in the repository (ADR 0075). A branch the owner
// named is taken from the remote when only the remote has it; otherwise it is made from the project's base.
// The goal remembers the repository, so its branch can be published from it later. Returns how it was found.
export const ensureGoalBranch = async (
	ports: Ports,
	repoPath: string,
	goal: Goal,
	signal: AbortSignal,
): Promise<"found" | "fetched" | "created"> => {
	const { git } = ports;
	const at = ports.now ? ports.now() : Date.now();

	updateGoal(ports.store, goal.goalId, (state) => ({ ...state, repoPath }), at);

	if (await git.headOf(repoPath, goal.branch, signal)) {
		return "found";
	}

	if (goal.ownerSet) {
		const fetched = await git.exec(
			"git",
			["fetch", goal.project.remote, `${goal.branch}:${goal.branch}`],
			repoPath,
			signal,
		);

		if (fetched.ok) {
			return "fetched";
		}
	}

	await fetchBase(ports, repoPath, goal.project, signal);
	await git.createBranch(
		repoPath,
		goal.branch,
		baseRefOf(goal.project),
		signal,
	);

	return "created";
};
