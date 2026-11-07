import {
	type StoredSpec,
	TaskMigration,
	type TaskOutcome,
} from "../versions/index.js";
import { migrateTask } from "./migrate-task.js";
import type { Engine } from "./types.js";

export const emptyOutcome = (): TaskOutcome => ({
	migrated: [],
	displaced: [],
	draining: [],
	unfinished: [],
});

const LISTS = {
	[TaskMigration.Migrated]: "migrated",
	[TaskMigration.Displaced]: "displaced",
	[TaskMigration.Draining]: "draining",
	[TaskMigration.Unfinished]: "unfinished",
} satisfies Partial<Record<TaskMigration, keyof TaskOutcome>>;

// Lock-free: the caller holds the project key. Every task of store.listTasks({ projectId }), one at a time;
// a task whose migration throws is warned about and listed as unfinished.
export const migrateTasks = async (
	engine: Engine,
	projectId: string,
	target: StoredSpec,
): Promise<TaskOutcome> => {
	const outcome = emptyOutcome();

	for (const task of engine.store.listTasks({ projectId })) {
		const result = await migrateTask(engine, task.id, target).catch(
			(error: unknown) => {
				engine.onError(error);

				return TaskMigration.Unfinished;
			},
		);

		if (result !== TaskMigration.Kept) {
			outcome[LISTS[result]].push(task.key);
		}
	}

	return outcome;
};
