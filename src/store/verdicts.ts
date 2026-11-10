import type Database from "better-sqlite3";
import { z } from "zod";

const verdictRow = z.object({
	threadId: z.string(),
	context: z.string(),
	body: z.string().nullable(),
});

export type VerdictData = z.infer<typeof verdictRow>;

// The evaluator's hand-over (ADR 0052). The store keeps the thread the task waits on, the context it was armed
// with and the verdict JSON; the evaluator module owns both JSON texts, the store checks nothing else.
export const verdictFunctions = (db: Database.Database) => {
	const getVerdictData = (taskId: string): VerdictData | undefined => {
		const row = db
			.prepare(
				"SELECT thread_id AS threadId, context, body FROM task_verdicts WHERE task_id = ?",
			)
			.get(taskId);

		return row === undefined ? undefined : verdictRow.parse(row);
	};

	// The task now waits on this thread; an earlier thread's verdict is forgotten.
	const armVerdict = (
		taskId: string,
		threadId: string,
		context: string,
	): void => {
		db.prepare(
			`INSERT INTO task_verdicts (task_id, thread_id, context, body, updated_at) VALUES (?, ?, ?, NULL, ?)
			ON CONFLICT (task_id) DO UPDATE SET thread_id = excluded.thread_id, context = excluded.context,
				body = NULL, updated_at = excluded.updated_at`,
		).run(taskId, threadId, context, new Date().toISOString());
	};

	// Only the thread the task waits on may leave a verdict; true when it was stored.
	const saveVerdictBody = (
		taskId: string,
		threadId: string,
		body: string,
	): boolean =>
		db
			.prepare(
				`UPDATE task_verdicts SET body = ?, updated_at = ? WHERE task_id = ? AND thread_id = ?`,
			)
			.run(body, new Date().toISOString(), taskId, threadId).changes > 0;

	const clearVerdict = (taskId: string): void => {
		db.prepare("DELETE FROM task_verdicts WHERE task_id = ?").run(taskId);
	};

	return { getVerdictData, armVerdict, saveVerdictBody, clearVerdict };
};
