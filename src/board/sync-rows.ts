import { type Store, SyncStatus } from "../store/index.js";
import { taskLink, taskLinks } from "../sync/index.js";

// The board field of each task that carries a Linear issue (ADR 0073), by task id.
export const linearRows = (store: Pick<Store, "listSyncByStatus">) =>
	new Map(
		[...taskLinks(store.listSyncByStatus(SyncStatus.Linked))].map(
			([taskId, linear]) => [taskId, { linear }] as const,
		),
	);

export const linearDetailOf = (
	store: Pick<Store, "syncItemOfTask">,
	taskId: string,
) => {
	const linear = taskLink(store.syncItemOfTask(taskId));

	return linear ? { linear } : {};
};
