import { ensureCoreTask } from "./create.js";
import type { Engine } from "./types.js";

// Tasks made before the engine ran, or while the core was down, get their core task here.
export const backfill = async (engine: Engine) => {
	for (const task of engine.store.listTasks()) {
		if (!engine.store.getCoreTask(task.id)) {
			await ensureCoreTask(engine, task.id).catch(engine.onError);
		}
	}
};
