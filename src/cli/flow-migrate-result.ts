import type { PluginCliResult } from "@get-bb/plugin-sdk";
import type { Project } from "../store/index.js";
import type { MigrateResult } from "../versions/index.js";
import { migrateAgain, showHint } from "./flow-hints.js";
import { issuesFail } from "./flow-input.js";
import { outcomeLines } from "./flow-result.js";
import { reply } from "./format.js";
import type { FlowMigrated } from "./types-flow.js";

// `given` is the command's --project value.
export const migrateReply = (
	json: boolean,
	project: Project,
	result: MigrateResult,
	given: string | undefined,
): PluginCliResult => {
	if (!result.ok) {
		return issuesFail(result.issues, "invalid_version", showHint(given));
	}

	const { prefix } = project;
	const migrated: FlowMigrated = {
		project,
		version: result.version,
		migrated: result.migrated,
		displaced: result.displaced,
		draining: result.draining,
		unfinished: result.unfinished,
	};

	if (result.version === null) {
		return reply(
			json,
			migrated,
			`${prefix} has no stored versions; nothing to migrate`,
		);
	}

	const lines = [
		`Migrated ${prefix} to version ${result.version}`,
		...outcomeLines(migrated),
		...(migrated.draining.length > 0 ? [migrateAgain(prefix)] : []),
	];

	return reply(json, migrated, lines.join("\n"));
};
