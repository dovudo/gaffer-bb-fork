import {
	ApplyMode,
	type ApplyResult,
	applyWarnings,
	REGISTRY_KEY,
} from "../versions/index.js";
import { applyChecks } from "./apply-checks.js";
import { CHANGED_CHANNEL } from "./call.js";
import { emptyOutcome, migrateTasks } from "./migrate-tasks.js";
import { reconcileProject } from "./reconcile-all.js";
import { storedSpecOf } from "./stored-spec.js";
import type { Engine } from "./types.js";
import type { ExpectedLatest } from "./types-state.js";

// Under REGISTRY_KEY, then the project key: parse and check (`expected` too, ADR 0029), store, refresh
// the registration, and on Migrate reconcile then migrate the project's tasks; publishes once (ADR 0021).
// Drain stores and registers only: no task is touched and all four TaskOutcome lists are empty.
export const applyFlowVersion = (
	engine: Engine,
	projectId: string,
	spec: unknown,
	mode: ApplyMode,
	expected?: ExpectedLatest,
): Promise<ApplyResult> => {
	const { serialize } = engine.versions;

	return serialize(REGISTRY_KEY, () =>
		serialize(projectId, async (): Promise<ApplyResult> => {
			const checked = applyChecks(engine, projectId, spec, expected);

			if ("issues" in checked) {
				return { ok: false, issues: checked.issues };
			}

			const row = engine.store.addFlowVersion(
				projectId,
				JSON.stringify(checked.spec),
			);
			engine.versions.refresh();
			const target = storedSpecOf(engine, row.id);

			if (!target.ok) {
				return { ok: false, issues: [target.reason] };
			}

			if (mode === ApplyMode.Migrate) {
				await reconcileProject(engine, projectId);
			}

			const outcome =
				mode === ApplyMode.Migrate
					? await migrateTasks(engine, projectId, target)
					: emptyOutcome();
			engine.publish(CHANGED_CHANNEL, {});

			return {
				ok: true,
				version: row.version,
				warnings: applyWarnings(checked.spec),
				...outcome,
			};
		}),
	);
};
