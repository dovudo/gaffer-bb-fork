import type Database from "better-sqlite3";
import {
	mergePatch,
	resolveSettings,
	type Settings,
	settingsPatch,
} from "../settings/index.js";
import { projectFunctions } from "./projects.js";
import { settingsRow } from "./schemas.js";
import { checkedSettings } from "./settings-error.js";
import { selectSettings, upsertSettings } from "./sql.js";

// Every function throws `project <id> not found` for an unknown project.
export const settingFunctions = (database: Database.Database) => {
	const { getProject } = projectFunctions(database);

	const requireProject = (projectId: string) => {
		const project = getProject(projectId);

		if (!project) {
			throw new Error(`project ${projectId} not found`);
		}

		return project;
	};

	// The stored JSON text, or undefined when the project has no row.
	const storedData = (projectId: string) => {
		const row = database.prepare(selectSettings).get(projectId);

		return row === undefined ? undefined : settingsRow.parse(row).data;
	};

	// The stored overrides over the defaults; the defaults when there is no row.
	const getSettings = (projectId: string): Settings => {
		const { id, prefix } = requireProject(projectId);
		const stored = storedData(id);

		return checkedSettings(prefix, () =>
			resolveSettings(JSON.parse(stored ?? "{}")),
		);
	};

	// Whether the project has a settings row; effects refuse to run without one.
	const settingsConfigured = (projectId: string): boolean =>
		storedData(requireProject(projectId).id) !== undefined;

	// Applies a patch over the stored row, or over `{}` with reset; writes nothing on failure.
	const updateSettings = (projectId: string, patch: unknown, reset = false) => {
		const { id, prefix } = requireProject(projectId);
		const given = settingsPatch.parse(patch);
		const stored = reset ? undefined : storedData(id);
		const merged = checkedSettings(prefix, () =>
			mergePatch(JSON.parse(stored ?? "{}"), given),
		);
		const settings = checkedSettings(prefix, () => resolveSettings(merged));

		database.prepare(upsertSettings).run(id, JSON.stringify(merged));

		return settings;
	};

	return { getSettings, settingsConfigured, updateSettings };
};
