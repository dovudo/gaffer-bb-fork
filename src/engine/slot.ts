import { runningStage } from "../queue/index.js";
import { KANBAN_SPEC } from "../spec/index.js";
import type { Engine } from "./types.js";

const maxRunningOf = (engine: Engine, projectId: string) => {
	try {
		return engine.store.getSettings(projectId).maxRunning;
	} catch {
		return 0;
	}
};

// A parked task the engine sends back to work by itself takes a slot like a queued start (ADR 0059, 0088): it waits
// while its project already runs `maxRunning` tasks, read fresh, so the queue's starts of this pass count. No limit
// for a manual queue (maxRunning 0) or an engine without the queue.
export const slotFree = async (engine: Engine, projectId: string) => {
	const max = maxRunningOf(engine, projectId);

	if (!engine.queue || max === 0) {
		return true;
	}

	const running = (await engine.core.listTasks()).filter((core) => {
		const link = engine.store.findByCoreTask(core.id);
		const task = link && engine.store.getTaskById(link.taskId);
		const pinned = engine.versions.pinned.ofTask(core);

		return (
			task?.projectId === projectId &&
			runningStage(pinned.ok ? pinned.spec : KANBAN_SPEC, core.stageName)
		);
	}).length;

	return running < max;
};
