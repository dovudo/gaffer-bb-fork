import { BriefState, type Store } from "../store/index.js";
import type { Threads } from "../threads/index.js";

// "Разобрать заново": the stop's brief is written again from scratch; a briefer still writing it is stopped and
// archived.
export const briefAgain = async (
	store: Pick<Store, "getBrief" | "queueBrief">,
	threads: Pick<Threads, "stop" | "archive">,
	taskId: string,
	counter: number,
) => {
	const row = store.getBrief(taskId);

	if (row?.state === BriefState.Running && row.threadId) {
		await threads.stop(row.threadId).catch(() => {});
		await threads.archive(row.threadId).catch(() => {});
	}

	store.queueBrief(taskId, counter);
};
