// Migration id 32 (ADR 0075): a goal's own branch and the pull request state Gaffer keeps for it, and the last
// status of a pull request as `gh pr view` reported it (a goal's or a single task's). `goal_branches.state` and
// `pr_statuses.data` are JSON owned by src/goals/; `owner_set` is 1 when the owner named the branch (adopted),
// 0 when Gaffer named it. Times are epoch ms. Appended last on purpose: migration ids are positional.
export const goalBranchMigrations: string[] = [
	`CREATE TABLE goal_branches (
		goal_task_id TEXT PRIMARY KEY REFERENCES tasks(id) ON DELETE CASCADE,
		branch TEXT NOT NULL,
		owner_set INTEGER NOT NULL,
		state TEXT NOT NULL,
		updated_at INTEGER NOT NULL
	);
	CREATE TABLE pr_statuses (
		task_id TEXT PRIMARY KEY REFERENCES tasks(id) ON DELETE CASCADE,
		data TEXT NOT NULL,
		checked_at INTEGER NOT NULL
	)`,
];
