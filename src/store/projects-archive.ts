import type Database from "better-sqlite3";
import { projectRow } from "./schemas.js";
import { projectColumns } from "./sql.js";
import type { Project } from "./types.js";

// Archive state, rename and the guard of ADR 0058. An archived project keeps every row; it is only
// hidden and refuses new work.
export const projectArchiveFunctions = (
	db: Database.Database,
	getProject: (id: string) => Project | undefined,
) => {
	// Sets (a timestamp) or clears (null) the archive mark; undefined when the project does not exist.
	const setArchivedAt = (
		id: string,
		archivedAt: string | null,
	): Project | undefined => {
		db.prepare("UPDATE projects SET archived_at = ? WHERE id = ?").run(
			archivedAt,
			id,
		);

		return getProject(id);
	};

	const renameProject = (id: string, name: string): Project | undefined => {
		db.prepare("UPDATE projects SET name = ? WHERE id = ?").run(name, id);

		return getProject(id);
	};

	const listActiveProjects = (): Project[] =>
		db
			.prepare(
				`SELECT ${projectColumns} FROM projects WHERE archived_at IS NULL ORDER BY prefix`,
			)
			.all()
			.map((row) => projectRow.parse(row));

	// Throws for an archived project (new work is refused); a missing one passes, the caller reports it.
	const assertNotArchived = (id: string): void => {
		const project = getProject(id);

		if (project?.archivedAt) {
			throw new Error(
				`Gaffer: project ${project.prefix} is archived; restore it first (bb gaffer-bb project unarchive ${project.prefix})`,
			);
		}
	};

	return {
		setArchivedAt,
		renameProject,
		listActiveProjects,
		assertNotArchived,
	};
};
