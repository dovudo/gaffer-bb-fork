import type { Task as CoreTask } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { queueActionOf, queueStageOf } from "../queue/index.js";
import type { FlowSpec } from "../spec/index.js";
import type { Task } from "../store/index.js";
import { callEffect } from "./call.js";
import type { Engine } from "./types.js";

// Whether the queue starts this project's tasks by itself: the queue is on, the global and the project limit
// are above 0. Otherwise a released task starts at once, as before ADR 0065.
const queueRuns = async (engine: Engine, projectId: string) => {
	const port = engine.queue;

	if (!port || (await port.config()).maxTotal === 0) {
		return false;
	}

	try {
		return (
			engine.store.settingsConfigured(projectId) &&
			engine.store.getSettings(projectId).maxRunning > 0
		);
	} catch {
		return false;
	}
};

// A task whose dependencies are done joins the queue instead of starting (ADR 0065), so the project's running
// limit holds for it as for any other task: the queue starts it when a slot is free. Returns "queued" when the
// task is in the queue now (moved there or already in it), "refused: <reason>" when the move was refused, or
// null when the queue does not apply and the caller starts the task as before.
export const joinQueue = async (
	engine: Engine,
	task: Task,
	core: CoreTask<BoardData>,
	spec: FlowSpec,
): Promise<string | null> => {
	const queue = queueStageOf(spec);

	if (!queue || !(await queueRuns(engine, task.projectId))) {
		return null;
	}

	if (core.stageName === queue) {
		return "queued";
	}

	const action = queueActionOf(spec, core.stageName);

	if (!action) {
		return null;
	}

	const result = await callEffect(engine, task.id, action, core.counter);

	return result.ok ? "queued" : `refused: ${result.reason}`;
};
