import type { Task } from "../store/index.js";
import type { CoreTask } from "./engine-tasks.js";
import { ledgerOf } from "./ledger.js";
import type { TaskDetail } from "./schema-detail.js";

export const ledgerRowOf = (
	task: Task,
	core: CoreTask | undefined,
): TaskDetail["ledger"] => {
	const summary = ledgerOf(core);

	if (!summary || !core) {
		return null;
	}

	return {
		...summary,
		taskKey: task.key,
		type: "task",
		step: "build",
		hostId: null,
		worktree: core.data.worktreePath ?? null,
		runStartedAt: null,
		plan: null,
		feedback: core.data.reason ?? null,
		reviewedSha: core.data.review?.reviewedSha ?? null,
		reviewAt: null,
		boardApprovedSha: null,
		conflictStop: null,
		conflictFiles: null,
		revertRange: null,
		createdAt: Date.parse(task.createdAt),
		updatedAt: Date.parse(task.updatedAt),
	};
};
