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
