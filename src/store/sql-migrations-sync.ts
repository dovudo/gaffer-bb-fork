// Migration id 31 (ADR 0073): work found in an outside source (Linear first) and what became of it. One row per
// source item (`source`, `external_id`: e.g. linear, TRA-123): `pending` waits in the Inbox, `dismissed` is
// never offered again, `linked` is carried by a Gaffer task (`task_id`; null once that task is deleted, and the
// item is still not offered again). `remote_id` is the source's own id (Linear's issue uuid) for reading the
// item again; `item` is its last seen snapshot (JSON owned by src/sync/); `closed_noted_at` is when Gaffer saw the
// item closed in the source (its task got the note if it still waited); a reopened item clears it. Times are epoch ms. Appended last on purpose: migration ids
// are positional.
export const syncMigrations: string[] = [
	`CREATE TABLE sync_items (
		source TEXT NOT NULL,
		external_id TEXT NOT NULL,
		remote_id TEXT NOT NULL,
		url TEXT NOT NULL,
		status TEXT NOT NULL,
		task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
		item TEXT NOT NULL,
		closed_noted_at INTEGER,
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL,
		decided_at INTEGER,
		PRIMARY KEY (source, external_id)
	);
	CREATE INDEX sync_items_task ON sync_items (task_id)`,
];
