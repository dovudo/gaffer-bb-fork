// Migration id 19 (ADR 0051): interview sessions of the New task window. The JSON columns are owned by src/intake/.
export const intakeMigrations: string[] = [
	`CREATE TABLE intake_sessions (
		id TEXT PRIMARY KEY,
		project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
		thread_id TEXT UNIQUE,
		status TEXT NOT NULL,
		text TEXT NOT NULL,
		pending TEXT,
		brief TEXT,
		asked INTEGER NOT NULL DEFAULT 0,
		workspace TEXT,
		task_key TEXT,
		error TEXT,
		model TEXT,
		created_at TEXT NOT NULL,
		updated_at TEXT NOT NULL
	)`,
];
