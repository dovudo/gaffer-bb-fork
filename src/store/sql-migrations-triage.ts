// Migration id 24 (ADR 0063): what one-click triage already looked at and what it proposed.
// `triage_marks`: the last verdict per source (an outside bb thread id or a Gaffer task id) and the source's
// update time it was given for; a source that did not change since is not checked again. Times are epoch ms.
// `proposals`: a proposal waiting for the owner (kind new_task | continue_task); `body` is JSON owned by src/triage/.
// Appended last on purpose: migration ids are positional.
export const triageMigrations: string[] = [
	`CREATE TABLE triage_marks (
		source_id TEXT PRIMARY KEY,
		kind TEXT NOT NULL,
		source_updated_at INTEGER NOT NULL,
		verdict TEXT NOT NULL,
		proposal_id TEXT,
		checked_at INTEGER NOT NULL
	);
	CREATE TABLE proposals (
		id TEXT PRIMARY KEY,
		kind TEXT NOT NULL,
		task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
		thread_id TEXT,
		run_id TEXT NOT NULL,
		status TEXT NOT NULL,
		body TEXT NOT NULL,
		created_at INTEGER NOT NULL,
		decided_at INTEGER
	);
	CREATE INDEX proposals_task ON proposals (task_id, status);
	CREATE INDEX proposals_run ON proposals (run_id)`,
];
