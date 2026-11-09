// Migration ids 13-16 (ADRs 0046, 0047): task dependencies, the autostart mark and the epic's plan.
export const plannerMigrations: string[] = [
	`CREATE TABLE task_edges (
		blocker_task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
		blocked_task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
		PRIMARY KEY (blocker_task_id, blocked_task_id),
		CHECK (blocker_task_id <> blocked_task_id)
	)`,
	"ALTER TABLE tasks ADD COLUMN autostart INTEGER NOT NULL DEFAULT 0",
	`CREATE TABLE epic_plans (
		task_id TEXT PRIMARY KEY REFERENCES tasks(id) ON DELETE CASCADE,
		data TEXT NOT NULL
	)`,
	`CREATE TABLE epic_plan_tasks (
		epic_task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
		ref TEXT NOT NULL,
		task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
		PRIMARY KEY (epic_task_id, ref)
	)`,
];
