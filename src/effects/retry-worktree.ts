import type { BoardData } from "../flow/index.js";
import { reviewDirOf } from "./ai-review-steps.js";
import type { Ports } from "./ports.js";
import { messageOf } from "./say.js";

// Claim writes repoPath with worktreePath, so the linked project's path is only a fallback.
const repoPathOf = async (ports: Ports, data: BoardData, signal: AbortSignal) =>
	data.repoPath ?? (await ports.projects.locate(data.taskId, signal)).repoPath;

// The reviewer's checkout beside the task's worktree outlives a review that was cut short (stop, cancel, retry).
// Best effort and silent: a copy that is already gone, or a machine that cannot be reached, must not block the caller.
export const removeReviewCopy = async (
	ports: Ports,
	data: BoardData,
	signal: AbortSignal,
): Promise<void> => {
	if (!data.worktreePath) {
		return;
	}

	try {
		const repoPath = await repoPathOf(ports, data, signal);

		if (repoPath) {
			await ports.git.removeWorktree(
				repoPath,
				reviewDirOf(data.worktreePath),
				signal,
			);
		}
	} catch {
		// Nothing more can be done here.
	}
};

// Returns why the worktree could not be removed, or null. Reads no settings.
export const removeWorktree = async (
	ports: Ports,
	data: BoardData,
	signal: AbortSignal,
): Promise<string | null> => {
	if (!data.worktreePath) {
		return null;
	}

	await removeReviewCopy(ports, data, signal);

	try {
		const repoPath = await repoPathOf(ports, data, signal);

		if (!repoPath) {
			return "no repository";
		}

		if (await ports.git.removeWorktree(repoPath, data.worktreePath, signal)) {
			await ports.git.run("git worktree prune", repoPath, signal);

			return null;
		}

		return "git refused";
	} catch (error) {
		return messageOf(error);
	}
};

// A goal's planner works in `<worktreeRoot>/<KEY>.plan` (plan-steps.ts). A goal canceled while the planner ran,
// or after its process died, would keep that checkout forever. Best effort and silent, and only for a goal:
// any other task has no plan record and nothing to remove.
export const removePlannerCopy = async (
	ports: Ports,
	data: BoardData,
	signal: AbortSignal,
): Promise<void> => {
	try {
		if (ports.store.getPlanData(data.taskId) === undefined) {
			return;
		}

		const located = await ports.projects.locate(data.taskId, signal);
		const root = ports.settings(data.taskId).worktreeRoot.replace(/\/+$/, "");
		const directory = `${root}/${located.key}.plan`;
		const repoPath = located.repoPath ?? ports.settings(data.taskId).repoPath;

		if (repoPath) {
			await ports.git.removeWorktree(repoPath, directory, signal);
		} else {
			await ports.git.run(
				`rm -rf '${directory.replace(/'/g, "'\\''")}'`,
				"/",
				signal,
			);
		}
	} catch {
		// Nothing more can be done here.
	}
};
