import { gateOf } from "./call-gate.js";
import { submitFenced } from "./call-submit.js";
import { ensureCoreTask } from "./create.js";
import type { Engine } from "./types.js";
import type { CallResult } from "./types-state.js";

export { CHANGED_CHANNEL } from "./call-submit.js";

// callEffect's body under a held project key: gateOf (which reads the task after reconciliation), then always
// submit `expectedCounter: gate.task.counter` (ADR 0018); a core stale refusal answers `rejected (stale)`.
export const callUnlocked = async (
	engine: Engine,
	taskId: string,
	effect: string,
	expectedCounter?: number,
): Promise<CallResult> => {
	const coreTaskId = await ensureCoreTask(engine, taskId);
	const gate = await gateOf(
		engine,
		taskId,
		coreTaskId,
		effect,
		expectedCounter,
	);

	return gate.ok
		? submitFenced(engine, coreTaskId, effect, gate.task.counter)
		: gate;
};

// Calls an effect the task's pinned stage allows, one call of the project at a time (ADR 0019);
// a stale counter or a refusal comes back as a reason.
export const callEffect = async (
	engine: Engine,
	taskId: string,
	effect: string,
	expectedCounter?: number,
): Promise<CallResult> => {
	const task = engine.store.getTaskById(taskId);

	if (!task) {
		throw new Error(`Task not found: ${taskId}`);
	}

	return engine.versions.serialize(task.projectId, () =>
		callUnlocked(engine, taskId, effect, expectedCounter),
	);
};
