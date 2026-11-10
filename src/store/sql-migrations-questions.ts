// Migration id 21 (ADR 0057): the owner's question queue. One row per question of a builder or the evaluator;
// `blocking` is 1 when the task is parked on it, `answer` is NULL while it waits. Appended last on purpose:
// migration ids are positional.
export const questionMigrations: string[] = [
	`CREATE TABLE owner_questions (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
		question TEXT NOT NULL,
		blocking INTEGER NOT NULL DEFAULT 0,
		answer TEXT,
		asked_at TEXT NOT NULL,
		answered_at TEXT,
		source TEXT NOT NULL
	);
	CREATE INDEX owner_questions_task ON owner_questions (task_id, id)`,
];
