import type Database from "better-sqlite3";
import { z } from "zod";

const goalRow = z.object({
	goalId: z.string(),
	branch: z.string(),
	ownerSet: z.number().transform((value) => value === 1),
	state: z.string(),
	updatedAt: z.number(),
});

const statusRow = z.object({
	taskId: z.string(),
	data: z.string(),
	checkedAt: z.number(),
});

export type GoalBranchRow = z.infer<typeof goalRow>;
export type PrStatusRow = z.infer<typeof statusRow>;

const GOAL_COLUMNS = `goal_task_id AS goalId, branch, owner_set AS ownerSet, state, updated_at AS updatedAt`;

// A goal's branch and its delivery state (ADR 0075). The state is JSON the goals module owns; the store keeps it.
export const goalBranchFunctions = (db: Database.Database) => {
	const getGoalBranch = (goalId: string): GoalBranchRow | undefined => {
		const row = db
			.prepare(
				`SELECT ${GOAL_COLUMNS} FROM goal_branches WHERE goal_task_id = ?`,
			)
			.get(goalId);

		return row === undefined ? undefined : goalRow.parse(row);
	};

	const listGoalBranches = (): GoalBranchRow[] =>
		db
			.prepare(
				`SELECT ${GOAL_COLUMNS} FROM goal_branches ORDER BY goal_task_id`,
			)
			.all()
			.map((row) => goalRow.parse(row));

	// Names the branch; the state is replaced too, so a renamed branch starts with no pull request.
	const putGoalBranch = (
		goalId: string,
		branch: string,
		ownerSet: boolean,
		state: string,
		at: number,
	): void => {
		db.prepare(
			`INSERT INTO goal_branches (goal_task_id, branch, owner_set, state, updated_at) VALUES (?, ?, ?, ?, ?)
			ON CONFLICT (goal_task_id) DO UPDATE SET branch = excluded.branch, owner_set = excluded.owner_set,
			state = excluded.state, updated_at = excluded.updated_at`,
		).run(goalId, branch, ownerSet ? 1 : 0, state, at);
	};

	const saveGoalState = (goalId: string, state: string, at: number): void => {
		db.prepare(
			"UPDATE goal_branches SET state = ?, updated_at = ? WHERE goal_task_id = ?",
		).run(state, at, goalId);
	};

	const getPrStatus = (taskId: string): PrStatusRow | undefined => {
		const row = db
			.prepare(
				"SELECT task_id AS taskId, data, checked_at AS checkedAt FROM pr_statuses WHERE task_id = ?",
			)
			.get(taskId);

		return row === undefined ? undefined : statusRow.parse(row);
	};

	const listPrStatuses = (): PrStatusRow[] =>
		db
			.prepare(
				"SELECT task_id AS taskId, data, checked_at AS checkedAt FROM pr_statuses",
			)
			.all()
			.map((row) => statusRow.parse(row));

	const savePrStatus = (taskId: string, data: string, at: number): void => {
		db.prepare(
			`INSERT INTO pr_statuses (task_id, data, checked_at) VALUES (?, ?, ?)
			ON CONFLICT (task_id) DO UPDATE SET data = excluded.data, checked_at = excluded.checked_at`,
		).run(taskId, data, at);
	};

	return {
		getGoalBranch,
		listGoalBranches,
		putGoalBranch,
		saveGoalState,
		getPrStatus,
		listPrStatuses,
		savePrStatus,
	};
};
