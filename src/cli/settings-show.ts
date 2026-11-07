import { cliCommand } from "@get-bb/plugin-sdk";
import { guarded, settingsCall } from "./errors.js";
import { detail, reply } from "./format.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { pickProject } from "./resolve.js";
import { settingsRows } from "./settings-rows.js";
import type { CliDeps } from "./types.js";

// JSON: { project, configured, settings }, with the defaults when not configured.
export const settingsShow = ({ store }: CliDeps) =>
	cliCommand({
		summary: "Show the settings of a project",
		options: { project: PROJECT_OPTION, json: JSON_OPTION },
		run: (input, ctx) =>
			guarded(async () => {
				const project = pickProject(store, input.options.project, ctx);
				const configured = store.settingsConfigured(project.id);
				const settings = settingsCall(() => store.getSettings(project.id));
				const text = detail(settingsRows(store, project, configured, settings));

				return reply(
					input.options.json,
					{ project, configured, settings },
					text,
				);
			}),
	});
