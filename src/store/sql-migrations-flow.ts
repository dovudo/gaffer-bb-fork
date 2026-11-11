// Migration id 23 (ADR 0061): when each task entered and left each stage. `lane` is the board lane id of
// the stage at that time; `left_at` is NULL while the task is still there. Times are epoch milliseconds.
// Appended last on purpose: migration ids are positional.
export const flowMigrations: string[] = [
	`CREATE TABLE stage_visits (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
		stage TEXT NOT NULL,
		lane TEXT NOT NULL,
		entered_at INTEGER NOT NULL,
		left_at INTEGER
	);
	CREATE INDEX stage_visits_task ON stage_visits (task_id, id);
	CREATE INDEX stage_visits_left ON stage_visits (left_at)`,
];
