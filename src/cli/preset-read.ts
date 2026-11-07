import { cliCommand } from "@get-bb/plugin-sdk";
import type { Preset } from "../store/index.js";
import { guarded } from "./errors.js";
import { detail, reply, table } from "./format.js";
import { JSON_OPTION } from "./options.js";
import type { CliDeps } from "./types.js";

export const presetReadCommands = (
	{ store }: CliDeps,
	find: (name: string) => Preset,
) => ({
	"preset list": cliCommand({
		summary: "List presets",
		options: { json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const presets = store.listPresets();
				const rows = presets.map((item) => [
					item.name,
					item.providerId,
					item.modelId,
					item.reasoningLevel,
					item.permissionMode,
				]);
				const text = table(
					["NAME", "PROVIDER", "MODEL", "REASONING", "PERMISSION"],
					rows,
					"No presets.",
				);

				return reply(input.options.json, { presets }, text);
			}),
	}),
	"preset show": cliCommand({
		summary: "Show one preset",
		positionals: [{ name: "name", description: "Preset name", required: true }],
		options: { json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const preset = find(input.positionals.name);
				const text = detail([
					["Preset", preset.name],
					["Provider", preset.providerId],
					["Model", preset.modelId],
					["Reasoning", preset.reasoningLevel],
					["Permission", preset.permissionMode],
					["Environment", preset.environmentKind],
					["Base branch", preset.baseBranch ?? "-"],
					["Machine", preset.machineId ?? "-"],
					["Instructions", preset.instructions || "-"],
				]);

				return reply(input.options.json, { preset }, text);
			}),
	}),
});
