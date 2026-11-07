import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { presetInput } from "./inputs.js";
import { presetRow } from "./schemas.js";
import { presetColumns } from "./sql.js";
import type { Preset } from "./types.js";

export const presetFunctions = (db: Database.Database) => {
	const getPreset = (name: string): Preset | undefined => {
		const row = db
			.prepare(`SELECT ${presetColumns} FROM presets WHERE name = ?`)
			.get(name);

		return row === undefined ? undefined : presetRow.parse(row);
	};

	const savePreset = (input: unknown): Preset => {
		const data = presetInput.parse(input);

		db.prepare(
			`INSERT INTO presets (id, name, provider_id, model_id, reasoning_level,
				permission_mode, environment_kind, base_branch, machine_id, instructions)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT (name) DO UPDATE SET provider_id = excluded.provider_id,
				model_id = excluded.model_id, reasoning_level = excluded.reasoning_level,
				permission_mode = excluded.permission_mode,
				environment_kind = excluded.environment_kind,
				base_branch = excluded.base_branch, machine_id = excluded.machine_id,
				instructions = excluded.instructions`,
		).run(
			randomUUID(),
			data.name,
			data.providerId,
			data.modelId,
			data.reasoningLevel,
			data.permissionMode,
			data.environmentKind,
			data.baseBranch ?? null,
			data.machineId ?? null,
			data.instructions,
		);

		return presetRow.parse(getPreset(data.name));
	};

	const listPresets = (): Preset[] =>
		db
			.prepare(`SELECT ${presetColumns} FROM presets ORDER BY name`)
			.all()
			.map((row) => presetRow.parse(row));

	const deletePreset = (name: string): boolean =>
		db.prepare("DELETE FROM presets WHERE name = ?").run(name).changes > 0;

	return { getPreset, savePreset, listPresets, deletePreset };
};
