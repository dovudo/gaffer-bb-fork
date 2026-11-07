import { cliCommand } from "@get-bb/plugin-sdk";
import { fail, guarded } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION } from "./options.js";
import { presetReadCommands } from "./preset-read.js";
import { presetWriteCommands } from "./preset-write.js";
import type { CliDeps } from "./types.js";

export const presetCommands = (deps: CliDeps) => {
	const { store, changed } = deps;
	const find = (name: string) =>
		store.getPreset(name) ??
		fail(
			`preset not found: ${name}`,
			"preset_not_found",
			"run `bb gaffer-bb preset list`",
		);

	return {
		...presetWriteCommands(deps),
		...presetReadCommands(deps, find),
		"preset delete": cliCommand({
			summary: "Delete a preset",
			positionals: [
				{ name: "name", description: "Preset name", required: true },
			],
			options: { json: JSON_OPTION },
			run: (input) =>
				guarded(async () => {
					const preset = find(input.positionals.name);

					store.deletePreset(preset.name);
					changed();

					return reply(
						input.options.json,
						{ deleted: preset.name },
						`Deleted preset ${preset.name}`,
					);
				}),
		}),
	};
};
