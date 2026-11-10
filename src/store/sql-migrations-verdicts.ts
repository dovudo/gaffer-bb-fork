// Migration id 19 (ADR 0052): the evaluator's verdict on its way from the `gaffer_verdict` tool to the evaluate
// effect. One row per task: the thread the task waits on, and its verdict once it gave one. JSON owned by src/evaluator/.
export const verdictMigrations: string[] = [
	`CREATE TABLE task_verdicts (
		task_id TEXT PRIMARY KEY REFERENCES tasks(id) ON DELETE CASCADE,
		thread_id TEXT NOT NULL,
		context TEXT NOT NULL,
		body TEXT,
		updated_at TEXT NOT NULL
	)`,
];
