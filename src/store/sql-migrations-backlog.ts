// Migration id 35 (ADR 0079): the weekly backlog review. `backlog_reviews`: one row per review agent thread of a
// project (`state` running | ready | failed; `tasks` the JSON array of the task ids it was given; `refusals`
// the reports refused so far). `backlog_flags`: one row per task a review found not worth keeping (`verdict`
// stale | duplicate | done-elsewhere | unclear, `why` plain Russian, `evidence` technical, `duplicate_of` a task
// key), `state` open | closed | kept; `kept_until` is when a kept task may be flagged again. Times are epoch ms.
// Appended last on purpose: migration ids are positional.
export const backlogMigrations: string[] = [
	`CREATE TABLE backlog_reviews (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
		state TEXT NOT NULL,
		tasks TEXT NOT NULL,
		thread_id TEXT,
		model TEXT,
		started_at INTEGER NOT NULL,
		nudged_at INTEGER,
		finished_at INTEGER,
		refusals INTEGER NOT NULL DEFAULT 0,
		error TEXT
	);
	CREATE TABLE backlog_flags (
		task_id TEXT PRIMARY KEY REFERENCES tasks(id) ON DELETE CASCADE,
		review_id INTEGER NOT NULL,
		verdict TEXT NOT NULL,
		why TEXT NOT NULL,
		evidence TEXT NOT NULL,
		duplicate_of TEXT,
		state TEXT NOT NULL,
		flagged_at INTEGER NOT NULL,
		kept_until INTEGER
	)`,
];
