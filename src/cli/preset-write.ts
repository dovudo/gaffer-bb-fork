import { cliCommand } from "@get-bb/plugin-sdk";
import { fail, guarded } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION } from "./options.js";
import { presetFields, presetInput } from "./preset-options.js";
import type { CliDeps } from "./types.js";

const required = (key: "provider" | "model" | "reasoning" | "permission") => ({
	...presetFields[key],
	required: true,
});

export const presetWriteCommands = ({ store, changed }: CliDeps) => ({
	"preset create": cliCommand({
		summary: "Create a preset: how agent threads are started",
		options: {
			name: { type: "string", required: true, description: "Preset name" },
			...presetFields,
			provider: required("provider"),
			model: required("model"),
			reasoning: required("reasoning"),
			permission: required("permission"),
			json: JSON_OPTION,
		},
		run: (input) =>
			guarded(async () => {
				const { options } = input;
				const given = presetInput(options.name, options);

				if (store.getPreset(options.name)) {
					fail(
						`preset already exists: ${options.name}`,
						"already_exists",
						"use `preset update`",
					);
				}

				const preset = store.savePreset({
					...given,
					environmentKind: given.environmentKind ?? "worktree",
					instructions: given.instructions ?? "",
				});
				changed();

				return reply(options.json, { preset }, `Created preset ${preset.name}`);
			}),
	}),
	"preset update": cliCommand({
		summary: "Change fields of a preset",
		positionals: [{ name: "name", description: "Preset name", required: true }],
		options: { ...presetFields, json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const { options } = input;
				const current = store.getPreset(input.positionals.name);

				if (!current) {
					return fail(
						`preset not found: ${input.positionals.name}`,
						"preset_not_found",
					);
				}

				const given = presetInput(current.name, options);
				const defined = Object.fromEntries(
					Object.entries(given).filter(([, value]) => value !== undefined),
				);
				const preset = store.savePreset({
					...current,
					baseBranch: current.baseBranch ?? undefined,
					machineId: current.machineId ?? undefined,
					...defined,
				});
				changed();

				return reply(options.json, { preset }, `Updated preset ${preset.name}`);
			}),
	}),
});
