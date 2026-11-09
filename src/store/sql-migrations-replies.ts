// A person's comment was sent to an agent thread and its answer is not yet a task comment.
// One row per thread: the answer of the thread's next finished turn is copied to the task.
export const replyMigrations: string[] = [
	`CREATE TABLE pending_replies (
		thread_id TEXT PRIMARY KEY,
		task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
		asked_at TEXT NOT NULL
	)`,
];
