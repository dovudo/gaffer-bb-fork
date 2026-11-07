import { emptyState } from "./empty-state.js";
import { pinnedActions, runningName } from "./read-names.js";
import type { Engine } from "./types.js";
import type { EngineState } from "./types-state.js";

export const coreTaskOf = async (engine: Engine, taskId: string) => {
	const link = engine.store.getCoreTask(taskId);

	return link ? engine.core.getTask(link.coreTaskId) : undefined;
};

// Actions and the running effect as the task's pinned spec has them; an unreadable pin has no actions
// and shows its reason. lastError stays raw.
export const readState = async (
	engine: Engine,
	taskId: string,
): Promise<EngineState> => {
	const task = await coreTaskOf(engine, taskId);

	if (!task) {
		return emptyState(
			taskId,
			engine.store.getCoreTask(taskId)?.coreTaskId ?? null,
		);
	}

	const pinned = engine.versions.pinned.ofTask(task);

	return {
		taskId,
		coreTaskId: task.id,
		stage: task.stageName,
		effectName: runningName(pinned, task.stageName, task.effectName),
		effectState: task.effectState,
		lastError: task.lastError,
		counter: task.counter,
		actions: pinnedActions(pinned, task.stageName),
		reason: pinned.ok ? (task.data.reason ?? null) : pinned.reason,
		branch: task.data.branch ?? null,
		worktreePath: task.data.worktreePath ?? null,
		attempts: task.data.attempts ?? 0,
		mergedSha: task.data.mergedSha ?? null,
		review: task.data.review ?? null,
	};
};
