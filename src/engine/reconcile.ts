import { hasStage } from "../spec/index.js";
import type { FlowMigration } from "../store/index.js";
import { pinOf, Reconciled, TaskMigration } from "../versions/index.js";
import { finishMigration } from "./finish-migration.js";
import type { Engine } from "./types.js";

const settled = (result: TaskMigration) =>
	result === TaskMigration.Unfinished
		? Reconciled.Unresolved
		: Reconciled.Resolved;

// Lock-free; the caller holds serialize(projectId). The intent's counter decides (ADR 0021):
// pin≠target, counter=c → resume update and call; pin=target, counter=c → resume the call;
// pin=target, counter≠c → mirror, delete, displace if idle in a removed stage; pin≠target, counter≠c → delete.
// Both resume cases go through finishMigration, which picks repin or displace from the current snapshot.
// A malformed core pin (pinOf) or a missing core task is Unresolved; the intent stays.
export const reconcileTask = async (
	engine: Engine,
	intent: FlowMigration,
): Promise<Reconciled> => {
	const { taskId, flowVersionId, expectedCounter } = intent;
	const coreTaskId = engine.store.getCoreTask(taskId)?.coreTaskId;
	const core = coreTaskId ? await engine.core.getTask(coreTaskId) : undefined;
	const pin = core ? pinOf(core) : undefined;

	if (!coreTaskId || !core || !pin?.ok) {
		return Reconciled.Unresolved;
	}

	if (core.counter === expectedCounter) {
		return settled(await finishMigration(engine, taskId, coreTaskId));
	}

	engine.store.removeFlowMigration(taskId);

	if (pin.pin !== flowVersionId) {
		return Reconciled.Resolved;
	}

	engine.store.setTaskFlowVersion(taskId, flowVersionId);
	const target = engine.versions.pinned.ofVersion(flowVersionId);
	const idle = core.effectName === null && core.effectState === null;

	if (!idle || !target.ok || hasStage(target.spec, core.stageName)) {
		return Reconciled.Resolved;
	}

	engine.store.addFlowMigration(taskId, flowVersionId, core.counter);

	return settled(await finishMigration(engine, taskId, coreTaskId));
};
