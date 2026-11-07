import type Database from "better-sqlite3";
import { z } from "zod";
import type { TaskPin } from "./types.js";
import { taskPinRow } from "./version-rows.js";

const pinRow = z.object({ flowVersionId: z.number().int().nullable() });

// The store pin: the creation pin, then a mirror of the core data's flowVersionId (ADR 0016).
export const taskPinFunctions = (db: Database.Database) => {
	// Throws `Task not found: <id>`.
	const taskFlowVersion = (taskId: string): number | null => {
		const row = db
			.prepare(
				"SELECT flow_version_id AS flowVersionId FROM tasks WHERE id = ?",
			)
			.get(taskId);

		if (row === undefined) {
			throw new Error(`Task not found: ${taskId}`);
		}

		return pinRow.parse(row).flowVersionId;
	};

	const setTaskFlowVersion = (
		taskId: string,
		flowVersionId: number | null,
	): void => {
		db.prepare("UPDATE tasks SET flow_version_id = ? WHERE id = ?").run(
			flowVersionId,
			taskId,
		);
	};

	// Each task of the project with its key, so callers can match pins to apply and migrate results.
	const taskPins = (projectId: string): TaskPin[] =>
		db
			.prepare(
				`SELECT t.id AS taskId, p.prefix || '-' || t.number AS key, t.flow_version_id AS flowVersionId
				FROM tasks t JOIN projects p ON p.id = t.project_id
				WHERE t.project_id = ? ORDER BY t.number`,
			)
			.all(projectId)
			.map((row) => taskPinRow.parse(row));

	return { taskFlowVersion, setTaskFlowVersion, taskPins };
};
