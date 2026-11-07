import type { Task } from "gaffer";
import type { Engine } from "../engine/index.js";
import { type BoardData, FLOW_NAME, StageName } from "../flow/index.js";

const CLOSED: ReadonlySet<string> = new Set([
	StageName.Done,
	StageName.Canceled,
]);

// Stored tasks of the project whose stage is neither done nor canceled. The stage is the core task's
// stageName, else the stored stage when there is no core task: the board's stageIdFor rule, kept
// here because src/setup does not import src/board (ADR 0026).
export const openTaskCount = async (
	engine: Engine,
	trackerId: string,
): Promise<number> => {
	const byTask = new Map<string, Task<BoardData>>();

	for (const task of await engine.core.listTasks()) {
		if (task.flowName === FLOW_NAME) {
			byTask.set(task.data.taskId, task);
		}
	}

	return engine.store
		.listTasks({ projectId: trackerId })
		.filter((task) => !CLOSED.has(byTask.get(task.id)?.stageName ?? task.stage))
		.length;
};
