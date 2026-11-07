import { requestStage } from "../engine/index.js";
import type { Task } from "../store/index.js";
import { sayBy } from "./effect-run.js";
import { requireEngine } from "./guard.js";
import type { BoardPorts } from "./types.js";

// A person's move to a stage id: requestStage picks the effect under the task's pin (ADR 0023) or refuses
// with a message; success writes `<request.label> by You`.
export const moveTo = async (
	ports: BoardPorts,
	task: Task,
	stageId: string,
): Promise<void> => {
	const request = await requestStage(requireEngine(ports), task.id, stageId);

	if (!request.ok) {
		throw new Error(request.message);
	}

	sayBy(ports, task, request.label);
};
