import { launchRefusal } from "../deps/index.js";
import { isRegistered, migrationSettled } from "./gate-steps.js";
import type { Engine } from "./types.js";
import type { Gate } from "./types-state.js";

// Gate step 4's refusal; gateOf and checkedCall share it so the texts cannot drift.
export const notAllowedReason = (effect: string, stage: string) =>
	`Gaffer: ${effect} is not allowed in ${stage}`;

// Gate steps 0-3 (see call-gate.ts), with today's texts: a settled migration, a registered non-internal
// name, a readable pin and a matching counter. Lock-free: the caller holds the project key. The core task
// is read after step 0, so the snapshot is the one after any reconciliation.
export const snapshotOf = async (
	engine: Engine,
	taskId: string,
	coreTaskId: string,
	effect: string,
	expectedCounter?: number,
): Promise<Gate> => {
	if (!(await migrationSettled(engine, taskId))) {
		return {
			ok: false,
			reason: `Gaffer: ${effect} waits for a flow migration; run migrateFlow`,
		};
	}

	const task = await engine.core.getTask(coreTaskId);

	if (!task || !isRegistered(engine, effect)) {
		return { ok: false, reason: `Gaffer: ${effect} is not allowed here` };
	}

	const pinned = engine.versions.pinned.ofTask(task);

	if (!pinned.ok) {
		return { ok: false, reason: `Gaffer: ${pinned.reason}` };
	}

	if (expectedCounter !== undefined && task.counter !== expectedCounter) {
		return { ok: false, reason: `Gaffer: ${effect} rejected (stale)` };
	}

	const refusal = launchRefusal(engine.store, pinned.spec, {
		taskId,
		stageId: task.stageName,
		effect,
	});

	return refusal === undefined
		? { ok: true, task, pinned }
		: { ok: false, reason: refusal };
};
