import { mainBlocker } from "./main-ready.js";
import type { Ports } from "./ports.js";
import type { TaskSettings } from "./types.js";

// Why the branch the task merges into cannot take the merge, or null. The project's base must be checked out
// clean in the main checkout, as before. A goal's branch (ADR 0075) need not be checked out at all; when it is,
// in the main checkout it must be clean there, and in any other worktree it is left alone.
export const targetBlocker = async (
	ports: Ports,
	settings: TaskSettings,
	repoPath: string,
	signal: AbortSignal,
) => {
	if (!settings.goal) {
		return mainBlocker(ports, settings.base, repoPath, signal);
	}

	if ((await ports.git.branchOf(repoPath, signal)) === settings.base) {
		return mainBlocker(ports, settings.base, repoPath, signal);
	}

	const where = await ports.git.checkedOutAt(repoPath, settings.base, signal);

	return where === null
		? null
		: `the goal's branch ${settings.base} is checked out in ${where}`;
};

// Moves the branch the task merges into up to the task's branch: a merge in the main checkout when it holds the
// target, else (only a goal's branch) a fenced ref update with no checkout.
export const forwardTarget = async (
	ports: Ports,
	settings: TaskSettings,
	repoPath: string,
	branch: string,
	signal: AbortSignal,
) =>
	settings.goal &&
	(await ports.git.branchOf(repoPath, signal)) !== settings.base
		? ports.git.advanceBranch(repoPath, settings.base, branch, signal)
		: ports.git.fastForward(repoPath, branch, signal);
