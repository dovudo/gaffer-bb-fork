// Migration id 34 (ADR 0078): the areas a task will change, as its plan named them (`touches`, a JSON array of
// path prefixes or globs; null is unknown), and the files it actually changed once merged (`changed`, a JSON
// array of paths; null until then). Appended last on purpose: migration ids are positional.
export const touchesMigrations: string[] = [
	`CREATE TABLE task_files (
		task_id TEXT PRIMARY KEY REFERENCES tasks(id) ON DELETE CASCADE,
		touches TEXT,
		changed TEXT
	)`,
];
