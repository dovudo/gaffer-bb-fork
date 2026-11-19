// Migration id 25 (ADR 0069): the owner brief of a task's stop under Needs you, written by a separate briefer
// agent. One row per task, the last stop only (`counter` is the core counter of that stop). `context` is the JSON
// the briefer's tool checks a report against; `body` the accepted brief, both owned by src/briefer/.
export const briefMigrations: string[] = [
	`CREATE TABLE task_briefs (
		task_id TEXT PRIMARY KEY REFERENCES tasks(id) ON DELETE CASCADE,
		counter INTEGER NOT NULL,
		state TEXT NOT NULL,
		thread_id TEXT,
		model TEXT,
		context TEXT,
		started_at INTEGER,
		nudged_at INTEGER,
		refusals INTEGER NOT NULL DEFAULT 0,
		body TEXT,
		rule TEXT,
		error TEXT,
		waiting_since INTEGER,
		updated_at TEXT NOT NULL
	)`,
];
