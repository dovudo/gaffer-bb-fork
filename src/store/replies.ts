import type Database from "better-sqlite3";
import { z } from "zod";

const pending = z.object({ taskId: z.string() });

export const replyFunctions = (db: Database.Database) => {
	// The thread owes the task an answer; a second comment before the answer keeps the one row.
	const markReply = (threadId: string, taskId: string): void => {
		db.prepare(
			`INSERT INTO pending_replies (thread_id, task_id, asked_at) VALUES (?, ?, ?)
			ON CONFLICT(thread_id) DO NOTHING`,
		).run(threadId, taskId, new Date().toISOString());
	};

	// Takes the mark: the caller that gets a task id is the only one that copies the answer.
	const takeReply = (threadId: string): string | undefined => {
		const row = db
			.prepare(
				"DELETE FROM pending_replies WHERE thread_id = ? RETURNING task_id AS taskId",
			)
			.get(threadId);

		return row === undefined ? undefined : pending.parse(row).taskId;
	};

	return { markReply, takeReply };
};
