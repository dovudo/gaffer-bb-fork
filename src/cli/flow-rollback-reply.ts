import type { PluginCliResult } from "@get-bb/plugin-sdk";
import { applyFlowVersion, type Engine } from "../engine/index.js";
import type { Project } from "../store/index.js";
import type { ApplyMode, PinnedSpec } from "../versions/index.js";
import { rollbackHeadline, versionName } from "./flow-headlines.js";
import { rollbackBaseHint, rollbackHint } from "./flow-hints.js";
import { applyReply } from "./flow-result.js";
import { reply } from "./format.js";
import type { FlowRolledBack } from "./types-flow.js";

// `version` is the active per-project version, which may be another row with the target's spec.
export const noopReply = (
	json: boolean,
	project: Project,
	target: number | null,
	version: number | null,
): PluginCliResult => {
	const same =
		version === target ? "" : ` (the spec of ${versionName(target)})`;
	const body: FlowRolledBack = { project, target, version, stored: false };

	return reply(
		json,
		body,
		`${project.prefix} already runs ${versionName(version)}${same}; nothing stored`,
	);
};

// Stores the restored spec on `base`; `given` is the command's --project value.
export const storeRollback = async (
	engine: Engine,
	project: Project,
	restored: PinnedSpec,
	input: { target: number | null; base: number | null; mode: ApplyMode },
	given: string | undefined,
	json: boolean,
): Promise<PluginCliResult> => {
	const { target, base, mode } = input;
	const result = await applyFlowVersion(
		engine,
		project.id,
		restored.spec,
		mode,
		{
			latest: base,
		},
	);

	return applyReply(json, project, result, {
		headline: (applied) =>
			rollbackHeadline(project.prefix, target, applied.version, mode),
		staleHint: rollbackBaseHint(given),
		refusalHint: rollbackHint(given),
		body: (applied) => ({ ...applied, target, stored: true }),
	});
};
