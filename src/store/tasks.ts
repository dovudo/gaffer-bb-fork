import type Database from "better-sqlite3";
import { taskCreate } from "./task-create.js";
import { taskQueries } from "./task-query.js";
import { taskUpdate } from "./task-update.js";
import type { Stage, Task } from "./types.js";

export const taskFunctions = (db: Database.Database) => {
	const queries = taskQueries(db);
	const { requireTask } = queries;

	const createTask = taskCreate(db, requireTask);

	const setStage = (id: string, stage: Stage): Task => {
		requireTask(id);
		db.prepare("UPDATE tasks SET stage = ? WHERE id = ?").run(stage, id);

		return requireTask(id);
	};

	const deleteTask = (id: string): boolean =>
		db.prepare("DELETE FROM tasks WHERE id = ?").run(id).changes > 0;

	return {
		...queries,
		...taskUpdate(db, queries),
		createTask,
		setStage,
		deleteTask,
	};
};
