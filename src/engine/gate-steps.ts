import { InternalEffect, Reconciled } from "../versions/index.js";
import { reconcileTask } from "./reconcile.js";
import type { Engine } from "./types.js";

const INTERNAL: string[] = Object.values(InternalEffect);

// Step 0, lock-free: a pending intent is reconciled first; a failure leaves it and counts as unresolved.
export const migrationSettled = async (engine: Engine, taskId: string) => {
	const intent = engine.store.flowMigrationOf(taskId);

	if (!intent) {
		return true;
	}

	const reconciled = await reconcileTask(engine, intent).catch(
		(error: unknown) => {
			engine.onError(error);

			return Reconciled.Unresolved;
		},
	);

	return reconciled === Reconciled.Resolved;
};

// Registered: listed by some stage of the registered union; internal names never pass.
export const isRegistered = (engine: Engine, effect: string) =>
	!INTERNAL.includes(effect) &&
	Object.values(engine.flow.stages).some((stage) =>
		stage.effects?.includes(effect),
	);
