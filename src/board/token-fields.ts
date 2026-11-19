import type { Task } from "../store/index.js";
import { countedThreads, limitOf, taskTokens } from "../usage/index.js";
import type { CoreTask } from "./engine-tasks.js";
import type { TaskDetail } from "./schema-detail.js";
import type { BoardPorts } from "./types.js";

// The project's tokenBudget, else null; a project with unset or invalid settings has none.
export const projectBudget = (
	ports: BoardPorts,
	projectId: string,
): number | null => {
	try {
		return ports.store.settingsConfigured(projectId)
			? ports.store.getSettings(projectId).tokenBudget
			: null;
	} catch {
		return null;
	}
};

// The board card's `tokens` (null until a thread reported) and the limit that applies to the task.
export const tokenFields = (
	ports: BoardPorts,
	task: Task,
	core: CoreTask | undefined,
) => {
	const threads = countedThreads(ports.store.listTaskThreads(task.id));
	const reported = threads.some((thread) => thread.tokens !== null);

	return {
		tokens: reported ? taskTokens(ports.store, task.id) : null,
		tokenLimit: limitOf(
			core?.data.tokenLimit,
			projectBudget(ports, task.projectId),
		),
	};
};

// The detail's per-thread token use. Reference threads are the user's own sessions and are left out.
export const tokenUsageOf = (
	ports: BoardPorts,
	task: Task,
	core: CoreTask | undefined,
): NonNullable<TaskDetail["tokenUsage"]> => ({
	total: taskTokens(ports.store, task.id),
	limit: tokenFields(ports, task, core).tokenLimit,
	stoppedByBudget: Boolean(core?.data.budgetStage),
	threads: countedThreads(ports.store.listTaskThreads(task.id)).map(
		(thread) => ({
			threadId: thread.threadId,
			title: thread.title,
			preset: thread.presetName,
			tokens: thread.tokens,
		}),
	),
});
