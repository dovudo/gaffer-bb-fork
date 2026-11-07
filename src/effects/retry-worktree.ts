import type { BoardData } from "../flow/index.js";
import type { Ports } from "./ports.js";
import { messageOf } from "./say.js";

// Claim writes repoPath with worktreePath, so the linked project's path is only a fallback.
const repoPathOf = async (ports: Ports, data: BoardData, signal: AbortSignal) =>
	data.repoPath ?? (await ports.projects.locate(data.taskId, signal)).repoPath;

// Returns why the worktree could not be removed, or null. Reads no settings.
export const removeWorktree = async (
	ports: Ports,
	data: BoardData,
	signal: AbortSignal,
): Promise<string | null> => {
	if (!data.worktreePath) {
		return null;
	}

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
