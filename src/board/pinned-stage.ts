import { ensureCoreTask, pinResolver, taskPinned } from "../engine/index.js";
import type { Task } from "../store/index.js";
import { stageIdFor } from "./engine-tasks.js";
import type { BoardPorts, PinnedStage } from "./types.js";

export const requireEngine = (ports: BoardPorts) => {
	const engine = ports.engine();

	if (!engine) {
		throw new Error("Gaffer engine is starting; try again in a moment");
	}

	return engine;
};

// The task's readable pin and stage (pinResolver/taskPinned at stageIdFor); throws while the engine
// starts, and throws `Gaffer: <reason>` for an unreadable pin. Nothing is written.
export const pinnedStage = async (
	ports: BoardPorts,
	task: Task,
): Promise<PinnedStage> => {
	const engine = requireEngine(ports);
	const core = await engine.core.getTask(await ensureCoreTask(engine, task.id));
	const stageId = stageIdFor(task, core);
	const pinned = taskPinned(
		ports.store,
		pinResolver(ports.store, engine),
		task,
		core,
	);

	if (!pinned.ok) {
		throw new Error(`Gaffer: ${pinned.reason}`);
	}

	return { pinned, stageId };
};
