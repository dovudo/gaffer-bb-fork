import { labelIn } from "../spec/index.js";
import { actionKind } from "./action-kind.js";
import { notAllowedReason, snapshotOf } from "./call-snapshot.js";
import { submitFenced } from "./call-submit.js";
import { ensureCoreTask } from "./create.js";
import type { Engine } from "./types.js";
import {
	ActionKind,
	type CheckedResult,
	type Prepare,
} from "./types-action.js";

// Under the project key: ensureCoreTask, snapshotOf (steps 0-3), then actionKind over the snapshot's pin.
// Missing answers notAllowedReason before prepare runs. Then labelIn and prepare; a refusal is returned.
// Then submitFenced on the snapshot's counter. The pin is read once, after reconciliation (ADR 0025).
export const checkedCall = async (
	engine: Engine,
	taskId: string,
	effect: string,
	prepare: Prepare,
): Promise<CheckedResult> => {
	const task = engine.store.getTaskById(taskId);

	if (!task) {
		throw new Error(`Task not found: ${taskId}`);
	}

	return engine.versions.serialize(task.projectId, async () => {
		const coreTaskId = await ensureCoreTask(engine, taskId);
		const gate = await snapshotOf(engine, taskId, coreTaskId, effect);

		if (!gate.ok) {
			return gate;
		}

		const { spec } = gate.pinned;
		const stage = gate.task.stageName;
		const kind = actionKind(spec, stage, effect);

		if (kind === ActionKind.Missing) {
			return { ok: false, reason: notAllowedReason(effect, stage) };
		}

		const label = labelIn(spec, effect);
		const refusal = await prepare(kind, label);

		if (refusal !== undefined) {
			return { ok: false, reason: refusal };
		}

		const result = await submitFenced(
			engine,
			coreTaskId,
			effect,
			gate.task.counter,
		);

		return result.ok ? { ok: true, label } : result;
	});
};
