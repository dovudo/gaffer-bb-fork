import { cliCommand } from "@get-bb/plugin-sdk";
import { guarded, settingsCall } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { pickProject } from "./resolve.js";
import { settingsPatchOf } from "./settings-input.js";
import { settingsConstraints, settingsFields } from "./settings-options.js";
import type { CliDeps } from "./types.js";

// The store validates the resulting overrides, not the stored row, so `--reset` or a
// field option repairs an invalid row.
export const settingsSet = ({ store, changed }: CliDeps) =>
	cliCommand({
		summary: "Change the settings of a project",
		description:
			"Only the given fields change. A project's effects run only once its settings are set; `--reset` alone accepts the defaults (no preset, no checks).",
		options: {
			project: PROJECT_OPTION,
			reset: {
				type: "boolean",
				description: "Start from the defaults; combine with field options",
			},
			...settingsFields,
			json: JSON_OPTION,
		},
		constraints: settingsConstraints,
		run: (input, ctx) =>
			guarded(async () => {
				const { options } = input;
				const project = pickProject(store, options.project, ctx);
				const patch = settingsPatchOf(options);
				const settings = settingsCall(() =>
					store.updateSettings(project.id, patch, options.reset),
				);
				changed();

				return reply(
					options.json,
					{ project, settings },
					`Updated settings of project ${project.prefix}`,
				);
			}),
	});
