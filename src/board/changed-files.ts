import { taskBaseOf } from "../goals/index.js";
import type { CoreTask } from "./engine-tasks.js";
import type { BoardPorts } from "./types.js";

// The files of the reviewed commit, not of whatever the worktree holds now.
export const changedFiles = async (
	ports: BoardPorts,
	core: CoreTask,
	tip: string,
	task: { id: string; projectId: string },
) => {
	const cwd = core.data.worktreePath ?? core.data.repoPath;

	if (!cwd) {
		return [];
	}

	try {
		const { projectId } = task;
		const git = ports.gitFor ? ports.gitFor(projectId) : ports.git;
		const files = await git.numstat(
			cwd,
			core.data.baseSha ??
				taskBaseOf(
					ports.store,
					task.id,
					ports.store.getSettings(projectId).base,
				),
			tip,
		);

		return files.map((file) => ({
			path: file.path,
			added: file.added,
			removed: file.deleted,
		}));
	} catch {
		return [];
	}
};
