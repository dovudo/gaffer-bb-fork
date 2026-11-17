import { FLOW_NAME } from "../flow/index.js";
import type { Task } from "../store/index.js";
import type { CliDeps } from "./types.js";

// The stage of every task as the engine core has it, as `show` reads it: a custom stage (ai_review,
// evaluating) included. The store knows only kanban stages and keeps the last one for a custom stage. Empty
// while the engine starts: the stored stage stands in.
export const liveStages = async ({
	engine,
}: Pick<CliDeps, "engine">): Promise<Map<string, string>> => {
	const stages = new Map<string, string>();
	const running = engine();

	if (!running) {
		return stages;
	}

	for (const core of await running.core.listTasks()) {
		if (core.flowName === FLOW_NAME) {
			stages.set(core.data.taskId, core.stageName);
		}
	}

	return stages;
};

export const stageOfTask = (stages: Map<string, string>, task: Task) =>
	stages.get(task.id) ?? task.stage;
