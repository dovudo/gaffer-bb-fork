import type { Engine } from "./types.js";

// Idempotent: the task id is the create requestId. A link to a core task that is gone (wiped database) is made again.
// The only writer of a new core task's data.flowVersionId: the store's creation pin (ADR 0016); after that,
// only a migration moves it.
export const ensureCoreTask = async (engine: Engine, taskId: string) => {
	const link = engine.store.getCoreTask(taskId);

	if (link && (await engine.core.getTask(link.coreTaskId))) {
		return link.coreTaskId;
	}

	const task = engine.store.getTaskById(taskId);

	if (!task) {
		throw new Error(`Task not found: ${taskId}`);
	}

	const coreTaskId = await engine.core.create(
		engine.flow,
		task.stage,
		{ taskId, flowVersionId: engine.store.taskFlowVersion(taskId) },
		{ requestId: taskId },
	);
	engine.store.linkCoreTask(taskId, coreTaskId);

	return coreTaskId;
};
