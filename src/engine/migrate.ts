import type { MigrateResult } from "../versions/index.js";
import { CHANGED_CHANNEL } from "./call.js";
import { emptyOutcome, migrateTasks } from "./migrate-tasks.js";
import { reconcileProject } from "./reconcile-all.js";
import { storedSpecOf } from "./stored-spec.js";
import type { Engine } from "./types.js";

// Under the project key: reconcile, migrate every task to the latest version, re-sync mirrors.
// A project without versions returns { ok: true, version: null } with empty lists and makes no core call.
export const migrateFlow = (
	engine: Engine,
	projectId: string,
): Promise<MigrateResult> =>
	engine.versions.serialize(projectId, async () => {
		const latest = engine.store.latestFlowVersion(projectId);

		if (!latest) {
			return { ok: true, version: null, ...emptyOutcome() };
		}

		await reconcileProject(engine, projectId);
		const target = storedSpecOf(engine, latest.id);

		if (!target.ok) {
			return { ok: false, issues: [target.reason] };
		}

		const outcome = await migrateTasks(engine, projectId, target);
		engine.publish(CHANGED_CHANNEL, {});

		return { ok: true, version: target.version, ...outcome };
	});
