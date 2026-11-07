import type Database from "better-sqlite3";
import { taskPatch } from "./inputs.js";
import type { taskQueries } from "./task-query.js";
import type { Task } from "./types.js";

type Value = string | number | null | undefined;

export const taskUpdate = (
	db: Database.Database,
	queries: ReturnType<typeof taskQueries>,
) => {
	const updateTask = (id: string, input: unknown): Task => {
		const patch = taskPatch.parse(input);
		const sets: string[] = [];
		const params: (string | number | null)[] = [];

		const entries: [string, Value][] = [
			["title", patch.title],
			["description", patch.description],
			["priority", patch.priority],
			["parent_task_id", patch.parentTaskId],
			["position", patch.position],
		];

		for (const [column, value] of entries) {
			if (value !== undefined) {
				sets.push(`${column} = ?`);
				params.push(value);
			}
		}

		queries.requireTask(id);
		sets.push("updated_at = ?");
		params.push(new Date().toISOString(), id);
		db.prepare(`UPDATE tasks SET ${sets.join(", ")} WHERE id = ?`).run(
			...params,
		);

		return queries.requireTask(id);
	};

	return { updateTask };
};
