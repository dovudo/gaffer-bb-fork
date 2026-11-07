import { LIVE } from "../effects/index.js";
import { StageName } from "../flow/index.js";
import { hasStage } from "../spec/index.js";
import { type StoredSpec, TaskMigration } from "../versions/index.js";
import { ensureCoreTask } from "./create.js";
import { finishMigration } from "./finish-migration.js";
import type { Engine } from "./types.js";

const CLOSED: string[] = [StageName.Done, StageName.Canceled];

const hasLiveThread = (engine: Engine, taskId: string) =>
	engine.store
		.listTaskThreads(taskId)
		.some((thread) => LIVE.includes(thread.liveStatus));

// Order: pending intent (unfinished, untouched), malformed or unreadable pin (unfinished, warned), closed
// (kept), already at target, draining, kept stage (intent, update, repin) or removed stage (intent,
// update, displace). Never re-enters a stage.
// Closed: the core stage is StageName.Done or StageName.Canceled, whatever the specs say; a closed task
// keeps its pin even when the target removes its stage.
// Already at target: re-sync the mirror; when idle in a stage the target lacks (a displace that failed
// before its goto), write a new intent at the current counter and call displace through finishMigration.
// No call when the stage exists or a displace is still running (effectState set).
// Draining: effectState set, or a task_threads row in LIVE from src/effects (Starting or Working; Idle is not).
export const migrateTask = async (
	engine: Engine,
	taskId: string,
	target: StoredSpec,
): Promise<TaskMigration> => {
	const coreTaskId = await ensureCoreTask(engine, taskId);
	const core = await engine.core.getTask(coreTaskId);

	if (!core || engine.store.flowMigrationOf(taskId)) {
		return TaskMigration.Unfinished;
	}

	const source = engine.versions.pinned.ofTask(core);

	if (!source.ok) {
		engine.onError(new Error(`migrate ${taskId}: ${source.reason}`));

		return TaskMigration.Unfinished;
	}

	if (CLOSED.includes(core.stageName)) {
		return TaskMigration.Kept;
	}

	const idle = core.effectName === null && core.effectState === null;

	if (source.pin === target.pin) {
		if (engine.store.taskFlowVersion(taskId) !== target.pin) {
			engine.store.setTaskFlowVersion(taskId, target.pin);
		}

		if (!idle || hasStage(target.spec, core.stageName)) {
			return TaskMigration.Kept;
		}
	} else if (!idle || hasLiveThread(engine, taskId)) {
		return TaskMigration.Draining;
	}

	engine.store.addFlowMigration(taskId, target.pin, core.counter);

	return finishMigration(engine, taskId, coreTaskId);
};
