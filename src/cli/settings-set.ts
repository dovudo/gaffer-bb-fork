import { cliCommand } from "@get-bb/plugin-sdk";
import { fail, guarded, settingsCall } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { pickProject } from "./resolve.js";
import { settingsPatchOf } from "./settings-input.js";
import { machineWarning } from "./settings-machine.js";
import { settingsConstraints, settingsFields } from "./settings-options.js";
import { textOf } from "./text.js";
import type { CliDeps } from "./types.js";

// The store validates the resulting overrides, not the stored row, so `--reset` or a
// field option repairs an invalid row.
export const settingsSet = (deps: CliDeps) => {
	const { store, changed } = deps;

	return cliCommand({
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
				const runbookFile = await textOf(
					deps,
					ctx,
					undefined,
					options["runbook-file"],
				);
				const patch = settingsPatchOf(options, runbookFile);
				// Checked before anything is written: a machine the linked bb project has no source on would
				// park every task of the project (ADR 0049); `--force` sets it anyway (the link may follow).
				const warning = await machineWarning(deps, project, options.machine);

				if (warning && !options.force) {
					fail(
						`${warning}. Nothing was changed.`,
						"machine_mismatch",
						"Link the project first (bb gaffer-bb project link …), or add --force to set the machine anyway.",
					);
				}

				const settings = settingsCall(() =>
					store.updateSettings(project.id, patch, options.reset),
				);
				changed();

				const text = `Updated settings of project ${project.prefix}`;

				return reply(
					options.json,
					{ project, settings, warning },
					warning ? `${text}\nWarning: ${warning}` : text,
				);
			}),
	});
};
