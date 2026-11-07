import type Database from "better-sqlite3";
import { coreTaskRow } from "./schemas.js";
import type { CoreTask } from "./types.js";

export const coreTaskFunctions = (db: Database.Database) => {
	const linkCoreTask = (taskId: string, coreTaskId: string): void => {
		db.prepare(
			`INSERT INTO core_tasks (task_id, core_task_id) VALUES (?, ?)
			ON CONFLICT (task_id) DO UPDATE SET core_task_id = excluded.core_task_id`,
		).run(taskId, coreTaskId);
	};

	const getCoreTask = (taskId: string): CoreTask | undefined => {
		const row = db
			.prepare(
				"SELECT task_id AS taskId, core_task_id AS coreTaskId FROM core_tasks WHERE task_id = ?",
			)
			.get(taskId);

		return row === undefined ? undefined : coreTaskRow.parse(row);
	};

	const findByCoreTask = (coreTaskId: string): CoreTask | undefined => {
		const row = db
			.prepare(
				"SELECT task_id AS taskId, core_task_id AS coreTaskId FROM core_tasks WHERE core_task_id = ?",
			)
			.get(coreTaskId);

		return row === undefined ? undefined : coreTaskRow.parse(row);
	};

	return { linkCoreTask, getCoreTask, findByCoreTask };
};
