import type Database from "better-sqlite3";
import { strandedRow, taskRow } from "./schemas.js";
import { taskColumns, taskFrom } from "./sql.js";
import type { Task } from "./types.js";

const REACH = `WITH RECURSIVE reach(id) AS (
	SELECT ? UNION SELECT e.blocked_task_id FROM task_edges e JOIN reach r ON e.blocker_task_id = r.id
) SELECT 1 AS found FROM reach WHERE id = ? LIMIT 1`;

// Dependencies between tasks: a blocker must be done before the tasks it blocks may start (ADR 0042).
export const edgeFunctions = (db: Database.Database) => {
	const rows = (sql: string, ...params: string[]): Task[] =>
		db
			.prepare(sql)
			.all(...params)
			.map((row) => taskRow.parse(row));

	// Whether `blocked` already reaches `blocker`, so the edge blocker → blocked would close a cycle.
	const wouldCycle = (blockerId: string, blockedId: string): boolean =>
		blockerId === blockedId ||
		db.prepare(REACH).get(blockedId, blockerId) !== undefined;

	const addEdge = (blockerId: string, blockedId: string): boolean => {
		if (wouldCycle(blockerId, blockedId)) {
			throw new Error("dependency would make a cycle");
		}

		return (
			db
				.prepare(
					"INSERT OR IGNORE INTO task_edges (blocker_task_id, blocked_task_id) VALUES (?, ?)",
				)
				.run(blockerId, blockedId).changes > 0
		);
	};

	const removeEdge = (blockerId: string, blockedId: string): boolean =>
		db
			.prepare(
				"DELETE FROM task_edges WHERE blocker_task_id = ? AND blocked_task_id = ?",
			)
			.run(blockerId, blockedId).changes > 0;

	const blockersOf = (taskId: string): Task[] =>
		rows(
			`SELECT ${taskColumns} FROM ${taskFrom} JOIN task_edges e ON e.blocker_task_id = t.id WHERE e.blocked_task_id = ? ORDER BY t.number`,
			taskId,
		);

	const dependentsOf = (taskId: string): Task[] =>
		rows(
			`SELECT ${taskColumns} FROM ${taskFrom} JOIN task_edges e ON e.blocked_task_id = t.id WHERE e.blocker_task_id = ? ORDER BY t.number`,
			taskId,
		);

	const setAutostart = (taskId: string, on: boolean): void => {
		db.prepare("UPDATE tasks SET autostart = ? WHERE id = ?").run(
			on ? 1 : 0,
			taskId,
		);
	};

	const autostartTasks = (): Task[] =>
		rows(
			`SELECT ${taskColumns} FROM ${taskFrom} WHERE t.autostart = 1 ORDER BY t.project_id, t.position, t.number`,
		);

	// Tasks that have not started and wait for a canceled blocker, with that blocker's key.
	const strandedBlocks = (): { taskId: string; blockerKey: string }[] =>
		db
			.prepare(
				`SELECT d.id AS taskId, p.prefix || '-' || b.number AS blockerKey
				FROM task_edges e
				JOIN tasks b ON b.id = e.blocker_task_id
				JOIN projects p ON p.id = b.project_id
				JOIN tasks d ON d.id = e.blocked_task_id
				WHERE b.stage = 'canceled' AND d.stage IN ('backlog', 'todo')
				ORDER BY d.id, b.number`,
			)
			.all()
			.map((row) => strandedRow.parse(row));

	return {
		strandedBlocks,
		addEdge,
		removeEdge,
		blockersOf,
		dependentsOf,
		wouldCycle,
		setAutostart,
		autostartTasks,
	};
};
