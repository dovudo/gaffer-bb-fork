// Migration ids 9-11 (ADR 0016, ADR 0021); sql.ts appends them after the board (0-4) and agent (5-8) files.
export const versionMigrations: string[] = [
	`CREATE TABLE flow_versions (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
		version INTEGER NOT NULL CHECK (version > 0),
		spec TEXT NOT NULL,
		created_at TEXT NOT NULL,
		UNIQUE (project_id, version)
	)`,
	// NULL is the built-in KANBAN_SPEC; versions are never deleted, so the reference has no action.
	"ALTER TABLE tasks ADD COLUMN flow_version_id INTEGER REFERENCES flow_versions(id)",
	`CREATE TABLE flow_migrations (
		task_id TEXT PRIMARY KEY REFERENCES tasks(id) ON DELETE CASCADE,
		flow_version_id INTEGER NOT NULL REFERENCES flow_versions(id),
		expected_counter INTEGER NOT NULL CHECK (expected_counter >= 0),
		created_at TEXT NOT NULL
	)`,
];
