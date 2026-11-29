import { SyncStatus } from "../store/index.js";
import type { SyncDeps } from "./deps.js";
import { issueOfRow } from "./item.js";
import { tasksByIdentifier } from "./match.js";
import { SyncSource } from "./types.js";

const LINEAR = SyncSource.Linear;

// The issue of a suggestion still waiting for a decision; anything else is refused.
export const pendingIssue = (deps: SyncDeps, identifier: string) => {
	const item = deps.store.syncItem(LINEAR, identifier);
	const issue = item && issueOfRow(item);

	if (!item || item.status !== SyncStatus.Pending || !issue) {
		throw new Error(`Gaffer: ${identifier} уже не ждёт решения во «Входящих»`);
	}

	return issue;
};

// A task made since the last sync that already names the issue: the suggestion is linked to it instead of
// making a second one (the sync's own matching rule). Null when no task names it.
export const linkNamed = (
	deps: SyncDeps,
	identifier: string,
): { identifier: string; key: string } | null => {
	const tasks = deps.store.listTasks();
	const taskId = tasksByIdentifier(tasks).get(identifier.toUpperCase());
	const task = tasks.find((entry) => entry.id === taskId);

	if (!task) {
		return null;
	}

	deps.store.decideSyncItem(
		LINEAR,
		identifier,
		{ status: SyncStatus.Linked, taskId: task.id },
		deps.now(),
	);

	return { identifier, key: task.key };
};

// «Не нужно»: never offered again.
export const dismissItem = (deps: SyncDeps, identifier: string): void => {
	pendingIssue(deps, identifier);
	deps.store.decideSyncItem(
		LINEAR,
		identifier,
		{ status: SyncStatus.Dismissed, taskId: null },
		deps.now(),
	);
};
