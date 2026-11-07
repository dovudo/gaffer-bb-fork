import { type Engine, STALE_FLOW } from "../engine/index.js";
import { canonicalJson } from "../setup/index.js";
import type { Project } from "../store/index.js";
import type { PinnedSpec } from "../versions/index.js";
import { fail } from "./errors.js";

// Rollback runs only with the engine, so these read through engine.store and engine.versions.pinned,
// never pinResolver's store fallback.

export const staleBase = (
	engine: Engine,
	project: Project,
	base: number | null,
	hint: string,
): void => {
	const latest = engine.store.latestFlowVersion(project.id)?.version ?? null;

	if (latest !== base) {
		fail(STALE_FLOW, "refused", hint);
	}
};

// By per-project version within the project, then read by its flow_versions id.
export const targetSpec = (
	engine: Engine,
	project: Project,
	version: number | null,
	hint: string,
): PinnedSpec => {
	const row =
		version === null
			? null
			: (engine.store
					.listFlowVersions(project.id)
					.find((entry) => entry.version === version) ??
				fail(
					`${project.prefix} has no flow version ${version}`,
					"version_not_found",
					hint,
				));
	const read = engine.versions.pinned.ofVersion(row?.id ?? null);

	return read.ok ? read : fail(read.reason, "invalid_version", hint);
};

// The active spec, or null when the latest version is unreadable, so the no-op check is skipped.
export const activeSpec = (
	engine: Engine,
	project: Project,
): PinnedSpec | null => {
	const latest = engine.store.latestFlowVersion(project.id);
	const read = engine.versions.pinned.ofVersion(latest?.id ?? null);

	return read.ok ? read : null;
};

// Key order never counts as a change.
export const sameSpec = (left: PinnedSpec, right: PinnedSpec): boolean =>
	canonicalJson(left.spec) === canonicalJson(right.spec);
