// Migration id 18 (ADR 0050): the task contract, the structured "what counts as done". JSON owned by src/contract/.
export const contractMigrations: string[] = [
	`CREATE TABLE task_contracts (
		task_id TEXT PRIMARY KEY REFERENCES tasks(id) ON DELETE CASCADE,
		body TEXT NOT NULL,
		approved_at TEXT,
		updated_at TEXT NOT NULL
	)`,
];
