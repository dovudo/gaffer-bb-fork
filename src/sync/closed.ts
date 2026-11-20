import { CommentKind, Stage, SyncStatus } from "../store/index.js";
import type { SyncDeps } from "./deps.js";
import { snapshotOf } from "./item.js";
import {
	CLOSED_NOTE,
	isClosedState,
	type LinearIssue,
	SyncSource,
} from "./types.js";

const LINEAR = SyncSource.Linear;
// A task still waiting to be done here gets the note; one that moved on is left alone.
const WAITING: ReadonlySet<string> = new Set([Stage.Backlog, Stage.Todo]);

const note = (deps: SyncDeps, taskId: string, issue: LinearIssue) => {
	const task = deps.store.getTaskById(taskId);

	if (task && WAITING.has(task.stage)) {
		deps.store.addComment({
			taskId,
			kind: CommentKind.System,
			authorName: "Gaffer",
			body: `${issue.identifier} ${CLOSED_NOTE} (${issue.stateName}): ${issue.url}. Задача не сдвинута: закройте её здесь, если она больше не нужна.`,
		});
	}
};

// Linked tasks whose issue left the open list: read those issues again (one call per 50) and keep their state;
// one closed in Linear is seen once (closed_noted_at) and noted on its task if the task still waits. Never moves
// a task. A failed read is reported and tried again on the next sync.
export const noteClosed = async (
	deps: SyncDeps,
	open: ReadonlySet<string>,
): Promise<number> => {
	const gone = deps.store
		.listSyncItems(LINEAR)
		.filter(
			(item) =>
				item.status === SyncStatus.Linked &&
				item.taskId !== null &&
				item.closedNotedAt === null &&
				!open.has(item.externalId),
		);

	if (gone.length === 0) {
		return 0;
	}

	const read = await deps.linear.issuesById(gone.map((item) => item.remoteId));

	if (!read.ok) {
		deps.warn(`linear sync: ${read.failure.message}`);

		return 0;
	}

	const now = deps.now();
	let closed = 0;

	for (const issue of read.value) {
		const item = gone.find((entry) => entry.remoteId === issue.id);

		if (!item?.taskId) {
			continue;
		}

		deps.store.setSyncSnapshot(LINEAR, item.externalId, snapshotOf(issue), now);

		if (isClosedState(issue.stateType)) {
			note(deps, item.taskId, issue);
			deps.store.setSyncClosedNoted(LINEAR, item.externalId, now);
			closed += 1;
		}
	}

	return closed;
};
