import type { Task as CoreTask } from "gaffer";
import { type BoardData, FLOW_NAME } from "../flow/index.js";
import type { Item } from "../queue/index.js";
import type { Engine } from "./types.js";

// The board's core tasks with their store task and pinned spec; a task whose pin cannot be read is left to the
// built-in spec, as rolesUnder does.
export const itemsOf = (engine: Engine, cores: CoreTask<BoardData>[]): Item[] =>
	cores.flatMap((core): Item[] => {
		const link = engine.store.findByCoreTask(core.id);
		const task = link && engine.store.getTaskById(link.taskId);
		const pinned = engine.versions.pinned.ofTask(core);

		return core.flowName === FLOW_NAME && task
			? [{ task, core, spec: pinned.ok ? pinned.spec : null }]
			: [];
	});
