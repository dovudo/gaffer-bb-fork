import type { Ports } from "./ports.js";
import type { Run } from "./say.js";

// The keys of the tasks of the same goal that merged earlier and changed one of the conflicting files.
export const changedBy = (
	ports: Ports,
	taskId: string,
	conflicts: readonly string[],
): string[] => {
	const task = ports.store.getTaskById(taskId);

	if (!task?.parentTaskId) {
		return [];
	}

	return ports.store
		.listTasks({ projectId: task.projectId })
		.filter(
			(other) =>
				other.id !== taskId &&
				other.parentTaskId === task.parentTaskId &&
				(ports.store.changedFilesOf(other.id) ?? []).some((file) =>
					conflicts.includes(file),
				),
		)
		.map((other) => other.key);
};

// After the merge: the files the task changed, for naming it in a later conflict of its goal (ADR 0078). Best
// effort; a failed read leaves the task without a list.
export const recordChanged = (
	ports: Ports,
	run: Run,
	repoPath: string,
	taskId: string,
	shas: { baseSha: string | null; mergedSha: string | null },
) =>
	run.step("changed files", async (signal) => {
		if (!shas.baseSha || !shas.mergedSha) {
			return null;
		}

		try {
			const files = await ports.git.numstat(
				repoPath,
				shas.baseSha,
				shas.mergedSha,
				signal,
			);

			ports.store.setChangedFiles(
				taskId,
				files.map((file) => file.path),
			);

			return files.length;
		} catch {
			return null;
		}
	});
