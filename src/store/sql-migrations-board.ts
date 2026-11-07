// Migration ids 0-4: projects, tasks, labels, comments.
export const boardMigrations: string[] = [
	`CREATE TABLE projects (
		id TEXT PRIMARY KEY,
		prefix TEXT NOT NULL UNIQUE CHECK (prefix = upper(prefix)),
		name TEXT NOT NULL,
		next_task_number INTEGER NOT NULL DEFAULT 1,
		bb_project_id TEXT,
		created_at TEXT NOT NULL
	)`,
	`CREATE TABLE tasks (
		id TEXT PRIMARY KEY,
		project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
		number INTEGER NOT NULL,
		title TEXT NOT NULL,
		description TEXT NOT NULL DEFAULT '',
		priority TEXT NOT NULL DEFAULT 'none'
			CHECK (priority IN ('urgent','high','medium','low','none')),
		parent_task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
		position REAL NOT NULL,
		stage TEXT NOT NULL DEFAULT 'backlog',
		created_at TEXT NOT NULL,
		updated_at TEXT NOT NULL,
		UNIQUE (project_id, number)
	)`,
	`CREATE TABLE labels (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
		name TEXT NOT NULL,
		UNIQUE (project_id, name)
	)`,
	`CREATE TABLE task_labels (
		task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
		label_id INTEGER NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
		PRIMARY KEY (task_id, label_id)
	)`,
	`CREATE TABLE comments (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
		kind TEXT NOT NULL CHECK (kind IN ('user','agent','system')),
		author_name TEXT NOT NULL,
		thread_id TEXT,
		body TEXT NOT NULL,
		created_at TEXT NOT NULL
	)`,
];
