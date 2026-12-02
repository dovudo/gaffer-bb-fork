// Migration id 36 (ADR 0083): the notice of a task the check before Review sent back to work. One row per task:
// the last reason, the round it goes back to and the loop's limit, how many returns since the task last reached
// Review (`returns`), when the last return happened, when it was pushed and when the owner dismissed the notice.
// `counter` is the core counter of the evaluation that sent it back: a replay of that step does not count twice.
// Times are epoch ms. Appended last on purpose: migration ids are positional.
export const reviewReturnMigrations: string[] = [
	`CREATE TABLE review_returns (
		task_id TEXT PRIMARY KEY REFERENCES tasks(id) ON DELETE CASCADE,
		reason TEXT NOT NULL,
		round INTEGER NOT NULL,
		max_rounds INTEGER NOT NULL,
		returns INTEGER NOT NULL,
		returned_at INTEGER NOT NULL,
		counter INTEGER NOT NULL,
		pushed_at INTEGER,
		dismissed_at INTEGER
	)`,
];
