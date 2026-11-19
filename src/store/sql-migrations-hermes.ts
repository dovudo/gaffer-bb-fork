// Migration ids 27 and 28 (ADR 0071): the Gaffer task that mirrors a Hermes review card, one per Hermes session.
// `item` is the card as `bb hermes review --json` last showed it (JSON owned by src/hermes/); `missing` is set
// while the card is not in the current review; `acted_at` is the owner's last action from Gaffer (epoch ms): a
// review read before it (or at the same ms) is not applied to the task; `error` is the last refusal of the Hermes CLI, for the card.
// Appended last on purpose: migration ids are positional.
export const hermesMigrations: string[] = [
	`CREATE TABLE hermes_tasks (
		session_id TEXT PRIMARY KEY,
		task_id TEXT NOT NULL UNIQUE REFERENCES tasks(id) ON DELETE CASCADE,
		item TEXT NOT NULL,
		missing INTEGER NOT NULL DEFAULT 0,
		acted_at INTEGER,
		error TEXT,
		updated_at INTEGER NOT NULL
	)`,
	// Migration id 28: when the last review Gaffer mirrored had finished (epoch ms, Hermes' run.finishedAt). The
	// sync makes tasks only from a newer one, so a card whose task the owner deleted is not made again from the
	// same review. One row at most.
	`CREATE TABLE hermes_mirror (
		id INTEGER PRIMARY KEY CHECK (id = 1),
		review_finished_at INTEGER NOT NULL
	)`,
];
