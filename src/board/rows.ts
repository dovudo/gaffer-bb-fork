import { Stage, type Store, type Task } from "../store/index.js";
import { type CoreTask, stageFor } from "./engine-tasks.js";
import type { TaskRow } from "./schema-row.js";

// The store keeps no write versions; the update time stands in and is never checked.
export const versionOf = (task: Task) =>
	Math.max(1, Date.parse(task.updatedAt) || 1);

export const taskRowOf = (
	store: Store,
	task: Task,
	core: CoreTask | undefined,
): TaskRow => ({
	id: task.id,
	tracker: task.projectId,
	key: task.key,
	number: task.number,
	title: task.title,
	description: task.description,
	status: stageFor(task, core),
	priority: task.priority,
	labels: store.listTaskLabels(task.id),
	version: versionOf(task),
	blockedBy: store
		.blockersOf(task.id)
		.filter((blocker) => blocker.stage !== Stage.Done)
		.map((blocker) => blocker.key),
	createdAt: Date.parse(task.createdAt),
	updatedAt: Date.parse(task.updatedAt),
});
