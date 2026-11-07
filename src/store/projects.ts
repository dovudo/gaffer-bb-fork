import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { projectInput } from "./inputs.js";
import { projectRow } from "./schemas.js";
import { projectColumns } from "./sql.js";
import type { Project } from "./types.js";

export const projectFunctions = (db: Database.Database) => {
	const getProject = (id: string): Project | undefined => {
		const row = db
			.prepare(`SELECT ${projectColumns} FROM projects WHERE id = ?`)
			.get(id);

		return row === undefined ? undefined : projectRow.parse(row);
	};

	const createProject = (input: unknown): Project => {
		const data = projectInput.parse(input);
		const id = randomUUID();

		db.prepare(
			`INSERT INTO projects (id, prefix, name, bb_project_id, created_at)
			VALUES (?, ?, ?, ?, ?)`,
		).run(
			id,
			data.prefix,
			data.name,
			data.bbProjectId ?? null,
			new Date().toISOString(),
		);

		return projectRow.parse(getProject(id));
	};

	const getProjectByPrefix = (prefix: string): Project | undefined => {
		const row = db
			.prepare(`SELECT ${projectColumns} FROM projects WHERE prefix = ?`)
			.get(prefix.toUpperCase());

		return row === undefined ? undefined : projectRow.parse(row);
	};

	const listProjects = (): Project[] =>
		db
			.prepare(`SELECT ${projectColumns} FROM projects ORDER BY prefix`)
			.all()
			.map((row) => projectRow.parse(row));

	const deleteProject = (id: string): boolean =>
		db.prepare("DELETE FROM projects WHERE id = ?").run(id).changes > 0;

	return {
		createProject,
		getProject,
		getProjectByPrefix,
		listProjects,
		deleteProject,
	};
};
