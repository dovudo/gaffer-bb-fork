import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { taskInput } from "./inputs.js";
import { countRow } from "./schemas.js";
import type { Task } from "./types.js";

// A new task is pinned to its project's latest flow version; NULL is KANBAN_SPEC (ADR 0016).
export const taskCreate = (
	db: Database.Database,
	requireTask: (id: string) => Task,
): Database.Transaction<(input: unknown) => Task> =>
	db.transaction((input: unknown): Task => {
		const data = taskInput.parse(input);
		const id = randomUUID();
		const now = new Date().toISOString();
		const bumped = db
			.prepare(
				"UPDATE projects SET next_task_number = next_task_number + 1 WHERE id = ? RETURNING next_task_number - 1 AS count",
			)
			.get(data.projectId);

		if (bumped === undefined) {
			throw new Error(`Project not found: ${data.projectId}`);
		}

		const last = db
			.prepare(
				"SELECT COALESCE(MAX(position), 0) AS count FROM tasks WHERE project_id = ?",
			)
			.get(data.projectId);

		db.prepare(
			`INSERT INTO tasks (id, project_id, number, title, description, priority,
				parent_task_id, position, created_at, updated_at, flow_version_id, preset_override)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
				(SELECT MAX(id) FROM flow_versions WHERE project_id = ?), ?)`,
		).run(
			id,
			data.projectId,
			countRow.parse(bumped).count,
			data.title,
			data.description ?? "",
			data.priority ?? "none",
			data.parentTaskId ?? null,
			data.position ?? countRow.parse(last).count + 1,
			now,
			now,
			data.projectId,
			data.presetOverride ?? null,
		);

		return requireTask(id);
	});
