import { EffectState, type Flow, type Task } from "gaffer";
import type { EngineCore } from "../../src/engine/index.js";
import type { BoardData } from "../../src/flow/index.js";
import { coreCall } from "./core-call.js";
import { coreCreate } from "./core-create.js";
import { coreHooks } from "./core-hooks.js";

// In-memory stand-in for the core: stages, a counter per task, requestId-idempotent create.
// getTask and listTasks hand out structuredClone snapshots, as the real core reads detached rows;
// tests change a task through `tasks` or the hooks.
export const createFakeCore = () => {
	const tasks = new Map<string, Task<BoardData>>();
	const definitions = new Map<string, Flow<BoardData>>();

	// Entering a stage moves the counter; its onEnter effect starts (waiting) and moves it again.
	const enterStage = (taskId: string, stageName: string) => {
		const task = tasks.get(taskId);
		const onEnter = definitions.get(taskId)?.stages[stageName]?.onEnter;

		if (!task) {
			return;
		}

		task.stageName = stageName;
		task.counter += 1;
		task.enteredAt = task.counter;
		task.effectName = null;
		task.effectState = null;

		if (onEnter) {
			task.counter += 1;
			task.effectName = onEnter;
			task.effectState = EffectState.Waiting;
		}
	};

	const hooks = coreHooks(tasks, enterStage);
	const core: EngineCore = {
		create: coreCreate(tasks, definitions, enterStage),
		call: coreCall(tasks, definitions, hooks.beforeCall),
		update: (taskId, change) => hooks.update(taskId, change),
		getTask: async (taskId) => {
			const task = tasks.get(taskId);

			return task && structuredClone(task);
		},
		listTasks: async () => structuredClone([...tasks.values()]),
	};

	return { core, enter: enterStage, tasks, hooks };
};
