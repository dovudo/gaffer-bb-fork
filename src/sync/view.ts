import { type SyncItem, SyncStatus } from "../store/index.js";
import { issueOfRow } from "./item.js";
import { isClosedState } from "./types.js";

// What a task shows of the Linear issue it carries: the badge with the state and the link.
export type TaskLink = {
	identifier: string;
	url: string;
	stateName: string;
	closed: boolean;
};

export const taskLink = (row: SyncItem | undefined): TaskLink | null => {
	const issue = row && issueOfRow(row);

	if (!row || row.status !== SyncStatus.Linked || !issue) {
		return null;
	}

	return {
		identifier: row.externalId,
		url: row.url,
		stateName: issue.stateName,
		closed: isClosedState(issue.stateType),
	};
};

// The links of every linked task, by task id (the board rows).
export const taskLinks = (rows: readonly SyncItem[]): Map<string, TaskLink> =>
	new Map(
		rows.flatMap((row) => {
			const link = taskLink(row);

			return row.taskId && link ? [[row.taskId, link] as const] : [];
		}),
	);
