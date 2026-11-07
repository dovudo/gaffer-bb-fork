import type Database from "better-sqlite3";
import { flowMigrationColumns } from "./sql.js";
import type { FlowMigration } from "./types.js";
import { flowMigrationRow } from "./version-rows.js";

// Durable migration intents (ADR 0021): written before the core pin moves, deleted after the mirror.
export const flowMigrationFunctions = (db: Database.Database) => {
	const select = `SELECT ${flowMigrationColumns} FROM flow_migrations`;
	const many = (rows: unknown[]) =>
		rows.map((row) => flowMigrationRow.parse(row));

	const flowMigrationOf = (taskId: string): FlowMigration | undefined => {
		const row = db.prepare(`${select} WHERE task_id = ?`).get(taskId);

		return row === undefined ? undefined : flowMigrationRow.parse(row);
	};

	// An upsert, for reconciliation's own resume; the migration loop never replaces a pending row.
	const addFlowMigration = (
		taskId: string,
		flowVersionId: number,
		expectedCounter: number,
	): FlowMigration => {
		db.prepare(
			`INSERT INTO flow_migrations (task_id, flow_version_id, expected_counter, created_at)
			VALUES (?, ?, ?, ?)
			ON CONFLICT (task_id) DO UPDATE SET flow_version_id = excluded.flow_version_id,
				expected_counter = excluded.expected_counter, created_at = excluded.created_at`,
		).run(taskId, flowVersionId, expectedCounter, new Date().toISOString());

		return flowMigrationRow.parse(flowMigrationOf(taskId));
	};

	const projectFlowMigrations = (projectId: string): FlowMigration[] =>
		many(
			db
				.prepare(
					`${select} WHERE task_id IN (SELECT id FROM tasks WHERE project_id = ?) ORDER BY created_at, task_id`,
				)
				.all(projectId),
		);

	const allFlowMigrations = (): FlowMigration[] =>
		many(db.prepare(`${select} ORDER BY created_at, task_id`).all());

	const removeFlowMigration = (taskId: string): void => {
		db.prepare("DELETE FROM flow_migrations WHERE task_id = ?").run(taskId);
	};

	return {
		addFlowMigration,
		flowMigrationOf,
		projectFlowMigrations,
		allFlowMigrations,
		removeFlowMigration,
	};
};
