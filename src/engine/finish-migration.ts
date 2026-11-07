import { hasStage } from "../spec/index.js";
import { InternalEffect, TaskMigration } from "../versions/index.js";
import type { Engine } from "./types.js";

// The durable protocol from step 3 on. Reads flowMigrationOf(taskId) and resolves the intent's target
// with engine.versions.pinned.ofVersion; the current core snapshot decides, not the state when the intent
// was written: displace when the target spec lacks the core stage (returns Displaced), else repin
// (Migrated). Then update the pin, call with the intent's counter and requestId
// `migrate:<taskId>:<target>:<counter>`, write the mirror, delete the intent.
// An unreadable target leaves the intent in place, warns and returns Unfinished. A counter that moved past
// the intent's, before the update or as a stale refusal of the call, leaves the intent too and returns
// Unfinished: reconciliation then decides by the counter rule (ADR 0021). A throw leaves the intent.
export const finishMigration = async (
	engine: Engine,
	taskId: string,
	coreTaskId: string,
): Promise<TaskMigration> => {
	const intent = engine.store.flowMigrationOf(taskId);
	const target =
		intent && engine.versions.pinned.ofVersion(intent.flowVersionId);
	const core = await engine.core.getTask(coreTaskId);

	if (!intent || !target || !core) {
		return TaskMigration.Unfinished;
	}

	if (!target.ok) {
		engine.onError(new Error(`migrate ${taskId}: ${target.reason}`));

		return TaskMigration.Unfinished;
	}

	if (core.counter !== intent.expectedCounter) {
		return TaskMigration.Unfinished;
	}

	const effect = hasStage(target.spec, core.stageName)
		? InternalEffect.Repin
		: InternalEffect.Displace;

	await engine.core.update(coreTaskId, (latest) => ({
		...latest,
		flowVersionId: intent.flowVersionId,
	}));

	const answer = await engine.core.call(coreTaskId, effect, {
		expectedCounter: intent.expectedCounter,
		requestId: `migrate:${taskId}:${intent.flowVersionId}:${intent.expectedCounter}`,
	});

	if (!answer.ok) {
		return TaskMigration.Unfinished;
	}

	engine.store.setTaskFlowVersion(taskId, intent.flowVersionId);
	engine.store.removeFlowMigration(taskId);

	return effect === InternalEffect.Repin
		? TaskMigration.Migrated
		: TaskMigration.Displaced;
};
