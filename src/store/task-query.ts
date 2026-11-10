import type Database from "better-sqlite3";
import { taskRow } from "./schemas.js";
import { taskColumns, taskFrom } from "./sql.js";
import type { Stage, Task } from "./types.js";

export type TaskFilter = {
	projectId?: string;
	// Only tasks of projects that are not archived (ADR 0058).
	activeProjects?: boolean;
	stage?: Stage;
	search?: string;
};

const KEY_PATTERN = /^([A-Za-z][A-Za-z0-9]*)-(\d+)$/;

export const taskQueries = (db: Database.Database) => {
	const getTaskById = (id: string): Task | undefined => {
		const row = db
			.prepare(`SELECT ${taskColumns} FROM ${taskFrom} WHERE t.id = ?`)
			.get(id);

		return row === undefined ? undefined : taskRow.parse(row);
	};

	const getTaskByKey = (key: string): Task | undefined => {
		const match = KEY_PATTERN.exec(key);

		if (match === null) {
			return undefined;
		}

		const row = db
			.prepare(
				`SELECT ${taskColumns} FROM ${taskFrom} WHERE p.prefix = ? AND t.number = ?`,
			)
			.get((match[1] ?? "").toUpperCase(), Number(match[2]));

		return row === undefined ? undefined : taskRow.parse(row);
	};

	const listTasks = (filter: TaskFilter = {}): Task[] => {
		const where: string[] = [];
		const params: (string | number)[] = [];

		if (filter.projectId !== undefined) {
			where.push("t.project_id = ?");
			params.push(filter.projectId);
		}

		if (filter.activeProjects) {
			where.push("p.archived_at IS NULL");
		}

		if (filter.stage !== undefined) {
			where.push("t.stage = ?");
			params.push(filter.stage);
		}

		if (filter.search !== undefined) {
			where.push("(t.title LIKE ? OR t.description LIKE ?)");
			params.push(`%${filter.search}%`, `%${filter.search}%`);
		}

		const clause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

		return db
			.prepare(
				`SELECT ${taskColumns} FROM ${taskFrom} ${clause} ORDER BY t.position, t.number`,
			)
			.all(...params)
			.map((row) => taskRow.parse(row));
	};

	const requireTask = (id: string): Task => {
		const task = getTaskById(id);

		if (task === undefined) {
			throw new Error(`Task not found: ${id}`);
		}

		return task;
	};

	return { getTaskById, getTaskByKey, listTasks, requireTask };
};
