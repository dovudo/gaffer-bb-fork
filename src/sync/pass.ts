import { SyncStatus } from "../store/index.js";
import { noteClosed } from "./closed.js";
import type { SyncDeps } from "./deps.js";
import { snapshotOf } from "./item.js";
import { tasksByIdentifier } from "./match.js";
import { type LinearIssue, type Outcome, SyncSource } from "./types.js";

export type SyncCounts = {
	// Open issues assigned to the owner.
	open: number;
	// New suggestions in the Inbox from this pass.
	created: number;
	// Found already in a Gaffer task by their identifier.
	matched: number;
	// Suggestions waiting in the Inbox after the pass.
	pending: number;
	// Linked issues seen closed in Linear in this pass.
	closed: number;
};

const LINEAR = SyncSource.Linear;

// Each open issue once: a known item gets its snapshot; a new one is linked to the task naming it, else waits
// in the Inbox. A pending one a task now names is linked.
const take = (deps: SyncDeps, issues: readonly LinearIssue[]) => {
	const named = tasksByIdentifier(deps.store.listTasks());
	const now = deps.now();
	let created = 0;
	let matched = 0;

	for (const issue of issues) {
		const kept = deps.store.syncItem(LINEAR, issue.identifier);
		const taskId = named.get(issue.identifier.toUpperCase()) ?? null;

		if (kept) {
			deps.store.setSyncSnapshot(
				LINEAR,
				issue.identifier,
				snapshotOf(issue),
				now,
			);

			if (kept.closedNotedAt !== null) {
				deps.store.setSyncClosedNoted(LINEAR, issue.identifier, null);
			}

			if (kept.status === SyncStatus.Pending && taskId !== null) {
				deps.store.decideSyncItem(
					LINEAR,
					issue.identifier,
					{ status: SyncStatus.Linked, taskId },
					now,
				);
				matched += 1;
			}

			continue;
		}

		const status = taskId === null ? SyncStatus.Pending : SyncStatus.Linked;

		deps.store.addSyncItem(
			{
				source: LINEAR,
				externalId: issue.identifier,
				status,
				taskId,
				...snapshotOf(issue),
			},
			now,
		);
		created += Number(taskId === null);
		matched += Number(taskId !== null);
	}

	return { created, matched };
};

// One sync with Linear (read only): suggestions for open issues not in Gaffer, out of the Inbox the ones no
// longer open for the owner, and the closed note on tasks whose issue was closed (noteClosed).
export const syncLinear = async (
	deps: SyncDeps,
): Promise<Outcome<SyncCounts>> => {
	const read = await deps.linear.openIssues();

	if (!read.ok) {
		return read;
	}

	const { issues } = read.value;
	const counts = take(deps, issues);
	const open = new Set(issues.map((issue) => issue.identifier));

	for (const item of deps.store.listSyncByStatus(SyncStatus.Pending)) {
		if (item.source === LINEAR && !open.has(item.externalId)) {
			deps.store.removePendingSyncItem(LINEAR, item.externalId);
		}
	}

	const closed = await noteClosed(deps, open);
	const pending = deps.store
		.listSyncByStatus(SyncStatus.Pending)
		.filter((item) => item.source === LINEAR).length;

	deps.changed();

	return {
		ok: true,
		value: { open: issues.length, ...counts, pending, closed },
	};
};
