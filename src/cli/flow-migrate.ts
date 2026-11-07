import { cliCommand } from "@get-bb/plugin-sdk";
import { migrateFlow } from "../engine/index.js";
import { engineOf } from "./engine-guard.js";
import { guarded } from "./errors.js";
import { migrateReply } from "./flow-migrate-result.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { pickProject } from "./resolve.js";
import type { CliDeps } from "./types.js";

// The engine publishes; the CLI never calls changed() (ADR 0031).
export const flowMigrate = (deps: CliDeps) =>
	cliCommand({
		summary: "Move every task of a project to its latest flow version",
		description:
			"Idle tasks are repinned, or displaced to needs_human when their stage was removed; busy tasks drain.",
		options: { project: PROJECT_OPTION, json: JSON_OPTION },
		run: (input, ctx) =>
			guarded(async () => {
				const given = input.options.project;
				const project = pickProject(deps.store, given, ctx);
				const result = await migrateFlow(engineOf(deps), project.id);

				return migrateReply(input.options.json, project, result, given);
			}),
	});
