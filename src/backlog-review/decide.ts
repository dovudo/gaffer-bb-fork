import type { ReviewDeps } from "./deps.js";
import { KEEP_MS } from "./types.js";

export type Closed = {
	closed: string[];
	failed: { key: string; message: string }[];
};

const dayOf = (at: number) => new Date(at).toISOString().slice(0, 10);

// «Закрыть»: each flagged task still open is cancelled through its flow with a comment naming the review.
export const closeFlagged = async (
	deps: ReviewDeps,
	taskIds: readonly string[],
): Promise<Closed> => {
	const result: Closed = { closed: [], failed: [] };
	const open = new Map(
		deps.store.openBacklogFlags().map((flag) => [flag.taskId, flag]),
	);

	for (const taskId of taskIds) {
		const flag = open.get(taskId);
		const task = deps.store.getTaskById(taskId);

		if (!flag || !task) {
			continue;
		}

		try {
			await deps.cancel(
				taskId,
				`Закрыта по проверке бэклога от ${dayOf(flag.flaggedAt)}: ${flag.why}`,
			);
			deps.store.closeBacklogFlag(taskId);
			result.closed.push(task.key);
		} catch (error) {
			result.failed.push({
				key: task.key,
				message: error instanceof Error ? error.message : String(error),
			});
		}
	}

	deps.changed();

	return result;
};

// «Оставить»: the task leaves the card and is not flagged again for KEEP_MS.
export const keepFlagged = (
	deps: ReviewDeps,
	taskIds: readonly string[],
): number => {
	const until = deps.now() + KEEP_MS;
	const kept = taskIds.filter((taskId) =>
		deps.store.keepBacklogTask(taskId, until),
	).length;

	deps.changed();

	return kept;
};
