import type { PluginCliResult } from "@get-bb/plugin-sdk";
import { STALE_FLOW } from "../engine/index.js";
import type { Project } from "../store/index.js";
import {
	type ApplyResult,
	TaskMigration,
	type TaskOutcome,
} from "../versions/index.js";
import { issuesFail } from "./flow-input.js";
import { reply } from "./format.js";
import type { ApplyReply, FlowApplied } from "./types-flow.js";

const LISTS = [
	TaskMigration.Migrated,
	TaskMigration.Displaced,
	TaskMigration.Draining,
	TaskMigration.Unfinished,
] as const;

export const outcomeLines = (outcome: TaskOutcome): string[] =>
	LISTS.filter((list) => outcome[list].length > 0).map(
		(list) => `${list}: ${outcome[list].join(", ")}`,
	);

// The only success/refusal branch of apply and rollback.
export const applyReply = (
	json: boolean,
	project: Project,
	result: ApplyResult,
	parts: ApplyReply,
): PluginCliResult => {
	if (!result.ok) {
		return result.issues.includes(STALE_FLOW)
			? issuesFail(result.issues, "refused", parts.staleHint)
			: issuesFail(result.issues, "invalid_spec", parts.refusalHint);
	}

	const applied: FlowApplied = {
		project,
		version: result.version,
		warnings: result.warnings,
		migrated: result.migrated,
		displaced: result.displaced,
		draining: result.draining,
		unfinished: result.unfinished,
	};
	const lines = [
		parts.headline(applied),
		...applied.warnings,
		...outcomeLines(applied),
	];

	return reply(json, parts.body(applied), lines.join("\n"));
};
