import type Database from "better-sqlite3";
import { threadInput } from "./inputs.js";
import { taskThreadRow } from "./schemas.js";
import { threadColumns } from "./sql.js";
import type { LiveStatus, TaskThread } from "./types.js";

export const threadFunctions = (db: Database.Database) => {
	const getThread = (threadId: string): TaskThread | undefined => {
		const row = db
			.prepare(`SELECT ${threadColumns} FROM task_threads WHERE thread_id = ?`)
			.get(threadId);

		return row === undefined ? undefined : taskThreadRow.parse(row);
	};

	const attachThread = (input: unknown): TaskThread => {
		const data = threadInput.parse(input);

		db.prepare(
			`INSERT INTO task_threads (task_id, thread_id, preset_name, title, live_status, attached_at)
			VALUES (?, ?, ?, ?, ?, ?)`,
		).run(
			data.taskId,
			data.threadId,
			data.presetName,
			data.title,
			data.liveStatus ?? "starting",
			new Date().toISOString(),
		);

		return taskThreadRow.parse(getThread(data.threadId));
	};

	const setLiveStatus = (threadId: string, status: LiveStatus): boolean =>
		db
			.prepare("UPDATE task_threads SET live_status = ? WHERE thread_id = ?")
			.run(status, threadId).changes > 0;

	// Keeps the largest total seen: bb reports a running total, so a repeated, replayed or late
	// report never lowers or doubles the thread's count (ADR 0044).
	const recordThreadTokens = (threadId: string, total: number): boolean =>
		db
			.prepare(
				`UPDATE task_threads SET tokens = ?
				WHERE thread_id = ? AND (tokens IS NULL OR tokens < ?)`,
			)
			.run(total, threadId, total).changes > 0;

	const listTaskThreads = (taskId: string): TaskThread[] =>
		db
			.prepare(
				`SELECT ${threadColumns} FROM task_threads WHERE task_id = ? ORDER BY attached_at, rowid`,
			)
			.all(taskId)
			.map((row) => taskThreadRow.parse(row));

	const detachThread = (threadId: string): boolean =>
		db.prepare("DELETE FROM task_threads WHERE thread_id = ?").run(threadId)
			.changes > 0;

	return {
		getThread,
		attachThread,
		setLiveStatus,
		recordThreadTokens,
		listTaskThreads,
		detachThread,
	};
};
