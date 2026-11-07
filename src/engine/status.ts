import { labelIn } from "../spec/index.js";
import { callEffect } from "./call.js";
import { ensureCoreTask } from "./create.js";
import { moveEffect } from "./move-effect.js";
import type { Engine } from "./types.js";

// The effect a move ran and its pinned label (ADR 0023).
export type StageRequest =
	| { ok: true; effect: string; label: string }
	| { ok: false; message: string };

// A move on the board or CLI to a stage id. The pin is resolved right after reading the task; the move
// runs the effect moveEffect picks under that pin (ADR 0023), fenced on the counter it was decided from,
// and returns the effect with its pinned label (labelIn).
export const requestStage = async (
	engine: Engine,
	taskId: string,
	target: string,
	expectedCounter?: number,
): Promise<StageRequest> => {
	const coreTaskId = await ensureCoreTask(engine, taskId);
	const task = await engine.core.getTask(coreTaskId);

	if (!task) {
		return { ok: false, message: "Gaffer: task is not in the engine" };
	}

	const pinned = engine.versions.pinned.ofTask(task);

	if (!pinned.ok) {
		return { ok: false, message: `Gaffer: ${pinned.reason}` };
	}

	const decision = moveEffect(
		pinned.spec,
		pinned.version,
		task.stageName,
		target,
	);

	if (!decision.ok) {
		return decision;
	}

	const result = await callEffect(
		engine,
		taskId,
		decision.effect,
		expectedCounter ?? task.counter,
	);

	return result.ok
		? {
				ok: true,
				effect: decision.effect,
				label: labelIn(pinned.spec, decision.effect),
			}
		: { ok: false, message: result.reason };
};
