import { callEffect, type Engine, ensureCoreTask } from "../engine/index.js";
import { moveTo } from "./flow.js";
import type { HermesStage } from "./stages.js";

// Moves a mirrored task to `stage` through its flow's own `goto` action, fenced on the counter it was seen at.
// A task already there, or with an effect running, is left alone; returns the refusal, or null.
export const moveTask = async (
	engine: Engine,
	taskId: string,
	stage: HermesStage,
): Promise<string | null> => {
	const coreTaskId = await ensureCoreTask(engine, taskId);
	const core = await engine.core.getTask(coreTaskId);

	if (!core || core.stageName === stage || core.effectName) {
		return null;
	}

	const result = await callEffect(engine, taskId, moveTo(stage), core.counter);

	return result.ok || result.reason.includes("stale") ? null : result.reason;
};
