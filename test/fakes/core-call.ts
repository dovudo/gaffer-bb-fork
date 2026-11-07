import { EffectState, type Flow, RejectReason, type Task } from "gaffer";
import type { EngineCore } from "../../src/engine/index.js";
import type { BoardData } from "../../src/flow/index.js";
import type { BeforeCall } from "./types.js";

// The fake core's call over its task map: beforeCall runs first; a call whose requestId equals
// lastRequestId answers lastRequestCounter again, as ../gaffer call.ts does; an accepted call records its
// requestId and leaves the effect waiting until the test finishes it.
export const coreCall =
	(
		tasks: Map<string, Task<BoardData>>,
		definitions: Map<string, Flow<BoardData>>,
		beforeCall: BeforeCall,
	): EngineCore["call"] =>
	async (taskId, effectName, options) => {
		await beforeCall(taskId, effectName);
		const task = tasks.get(taskId);
		const allowed = definitions.get(taskId)?.stages[task?.stageName ?? ""];
		const requestId = options?.requestId;

		if (!task || !allowed) {
			return { ok: false, reason: RejectReason.NotAllowed };
		}

		if (
			requestId !== undefined &&
			requestId === task.lastRequestId &&
			task.lastRequestCounter !== null
		) {
			return { ok: true, counter: task.lastRequestCounter };
		}

		if (
			options?.expectedCounter !== undefined &&
			options.expectedCounter !== task.counter
		) {
			return { ok: false, reason: RejectReason.Stale };
		}

		if (!allowed.effects?.includes(effectName)) {
			return { ok: false, reason: RejectReason.NotAllowed };
		}

		// A running effect is replaced, as the core preempts it.
		task.counter += 1;
		task.effectName = effectName;
		task.effectState = EffectState.Waiting;

		if (requestId !== undefined) {
			task.lastRequestId = requestId;
			task.lastRequestCounter = task.counter;
		}

		return { ok: true, counter: task.counter };
	};
