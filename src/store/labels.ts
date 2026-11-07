import type Database from "better-sqlite3";
import { labelRow } from "./schemas.js";

export const labelFunctions = (db: Database.Database) => {
	const addLabel = (taskId: string, name: string): void => {
		const label = name.trim();

		if (label === "") {
			throw new Error("Label name is empty");
		}

		db.transaction(() => {
			db.prepare(
				`INSERT OR IGNORE INTO labels (project_id, name)
				SELECT project_id, ? FROM tasks WHERE id = ?`,
			).run(label, taskId);
			db.prepare(
				`INSERT OR IGNORE INTO task_labels (task_id, label_id)
				SELECT t.id, l.id FROM tasks t
				JOIN labels l ON l.project_id = t.project_id AND l.name = ?
				WHERE t.id = ?`,
			).run(label, taskId);
		})();
	};

	const removeLabel = (taskId: string, name: string): boolean =>
		db
			.prepare(
				`DELETE FROM task_labels WHERE task_id = ? AND label_id IN
				(SELECT l.id FROM labels l JOIN tasks t ON t.project_id = l.project_id
				WHERE t.id = ? AND l.name = ?)`,
			)
			.run(taskId, taskId, name).changes > 0;

	const listTaskLabels = (taskId: string): string[] =>
		db
			.prepare(
				`SELECT l.name FROM labels l JOIN task_labels tl ON tl.label_id = l.id
				WHERE tl.task_id = ? ORDER BY l.name`,
			)
			.all(taskId)
			.map((row) => labelRow.parse(row).name);

	const listProjectLabels = (projectId: string): string[] =>
		db
			.prepare("SELECT name FROM labels WHERE project_id = ? ORDER BY name")
			.all(projectId)
			.map((row) => labelRow.parse(row).name);

	return { addLabel, removeLabel, listTaskLabels, listProjectLabels };
};
