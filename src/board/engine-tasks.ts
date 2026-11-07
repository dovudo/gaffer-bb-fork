import type { Task } from "gaffer";
import { coreTaskOf } from "../engine/index.js";
import { type BoardData, FLOW_NAME, isStageName } from "../flow/index.js";
import { Stage, type Task as StoredTask } from "../store/index.js";
import type { BoardPorts } from "./types.js";

export type CoreTask = Task<BoardData>;

// Every board-flow core task by store task id; empty while the engine starts.
export const engineTasks = async (ports: BoardPorts) => {
	const byTask = new Map<string, CoreTask>();
	const engine = ports.engine();

	if (!engine) {
		return byTask;
	}

	for (const task of await engine.core.listTasks()) {
		if (task.flowName === FLOW_NAME) {
			byTask.set(task.data.taskId, task);
		}
	}

	return byTask;
};

export const engineTaskOf = async (ports: BoardPorts, taskId: string) => {
	const engine = ports.engine();

	return engine ? coreTaskOf(engine, taskId) : undefined;
};

export const stageOf = (core: CoreTask | undefined) =>
	core && isStageName(core.stageName) ? core.stageName : null;

// The core's stage is the truth; the stored one follows it on the next projection pass.
export const stageFor = (task: StoredTask, core: CoreTask | undefined) =>
	Object.values(Stage).find((stage) => stage === core?.stageName) ?? task.stage;

// The raw stage id rows, details, the guard and hiddenEffects use: the core's stage name, which may be a
// custom stage, else the stored stage. `column` keeps stageFor (ADR 0022).
export const stageIdFor = (
	task: StoredTask,
	core: CoreTask | undefined,
): string => core?.stageName ?? task.stage;
