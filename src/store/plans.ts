import type Database from "better-sqlite3";
import { z } from "zod";
import type { Task } from "./types.js";

const dataRow = z.object({ data: z.string() });
const idRow = z.object({ taskId: z.string() });

type NewChild = {
	projectId: string;
	title: string;
	description: string;
	parentTaskId: string;
};

// An epic's plan is stored as the JSON the plan module owns; the store only keeps it and the tasks created from it.
export const planFunctions = (
	db: Database.Database,
	createTask: (input: unknown) => Task,
) => {
	const getPlanData = (epicId: string): string | undefined => {
		const row = db
			.prepare("SELECT data FROM epic_plans WHERE task_id = ?")
			.get(epicId);

		return row === undefined ? undefined : dataRow.parse(row).data;
	};

	const savePlanData = (epicId: string, data: string): void => {
		db.prepare(
			`INSERT INTO epic_plans (task_id, data) VALUES (?, ?)
			ON CONFLICT (task_id) DO UPDATE SET data = excluded.data`,
		).run(epicId, data);
	};

	const planChildId = (epicId: string, ref: string): string | undefined => {
		const row = db
			.prepare(
				"SELECT task_id AS taskId FROM epic_plan_tasks WHERE epic_task_id = ? AND ref = ?",
			)
			.get(epicId, ref);

		return row === undefined ? undefined : idRow.parse(row).taskId;
	};

	// One transaction: the task and its link to the plan item appear together, so a replay finds it.
	const createChild = db.transaction(
		(epicId: string, ref: string, input: NewChild): string => {
			const known = planChildId(epicId, ref);

			if (known) {
				return known;
			}

			const created = createTask(input);

			db.prepare(
				"INSERT INTO epic_plan_tasks (epic_task_id, ref, task_id) VALUES (?, ?, ?)",
			).run(epicId, ref, created.id);

			return created.id;
		},
	);

	const createPlanChild = (
		epicId: string,
		ref: string,
		input: NewChild,
	): string => createChild(epicId, ref, input);

	const planEpicIds = (): string[] =>
		db
			.prepare("SELECT task_id AS taskId FROM epic_plans ORDER BY task_id")
			.all()
			.map((row) => idRow.parse(row).taskId);

	return {
		getPlanData,
		savePlanData,
		planChildId,
		createPlanChild,
		planEpicIds,
	};
};
