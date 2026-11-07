// Migration ids 5-8: presets, agent threads, core task links, settings.
export const agentMigrations: string[] = [
	`CREATE TABLE presets (
		id TEXT PRIMARY KEY,
		name TEXT NOT NULL UNIQUE,
		provider_id TEXT NOT NULL,
		model_id TEXT NOT NULL,
		reasoning_level TEXT NOT NULL,
		permission_mode TEXT NOT NULL,
		environment_kind TEXT NOT NULL,
		base_branch TEXT,
		machine_id TEXT,
		instructions TEXT NOT NULL
	)`,
	`CREATE TABLE task_threads (
		task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
		thread_id TEXT NOT NULL UNIQUE,
		preset_name TEXT NOT NULL,
		title TEXT NOT NULL,
		live_status TEXT NOT NULL DEFAULT 'starting'
			CHECK (live_status IN ('starting','working','idle','completed','failed')),
		attached_at TEXT NOT NULL
	)`,
	`CREATE TABLE core_tasks (
		task_id TEXT PRIMARY KEY REFERENCES tasks(id) ON DELETE CASCADE,
		core_task_id TEXT NOT NULL
	)`,
	// `data` is a JSON object with only the fields the user set; no row means not configured.
	`CREATE TABLE project_settings (
		project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
		data TEXT NOT NULL
	)`,
];
