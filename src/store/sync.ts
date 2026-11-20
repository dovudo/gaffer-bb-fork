import type Database from "better-sqlite3";
import { z } from "zod";

// What became of an item found in an outside source (ADR 0073).
export enum SyncStatus {
	// Waits in the Inbox for the owner.
	Pending = "pending",
	// «Не нужно»: never offered again.
	Dismissed = "dismissed",
	// A Gaffer task carries it (accepted, or found by its identifier in a task).
	Linked = "linked",
}

const syncRow = z.object({
	source: z.string(),
	externalId: z.string(),
	remoteId: z.string(),
	url: z.string(),
	status: z.enum(SyncStatus),
	taskId: z.string().nullable(),
	item: z.string(),
	closedNotedAt: z.number().nullable(),
	createdAt: z.number(),
	updatedAt: z.number(),
	decidedAt: z.number().nullable(),
});

// src/sync/ owns the meaning of `item`.
export type SyncItem = z.infer<typeof syncRow>;

export type NewSyncItem = Pick<
	SyncItem,
	"source" | "externalId" | "remoteId" | "url" | "status" | "taskId" | "item"
>;

const select = `SELECT source, external_id AS externalId, remote_id AS remoteId, url, status, task_id AS taskId,
	item, closed_noted_at AS closedNotedAt, created_at AS createdAt, updated_at AS updatedAt,
	decided_at AS decidedAt FROM sync_items`;

export const syncFunctions = (db: Database.Database) => {
	const all = (where: string, ...values: string[]): SyncItem[] =>
		db
			.prepare(`${select} WHERE ${where} ORDER BY created_at, external_id`)
			.all(...values)
			.map((row) => syncRow.parse(row));

	const syncItem = (source: string, externalId: string) =>
		all("source = ? AND external_id = ?", source, externalId)[0];

	// A new item; one that exists is left as it is (the caller checked first).
	const addSyncItem = (item: NewSyncItem, now: number): void => {
		db.prepare(
			`INSERT OR IGNORE INTO sync_items (source, external_id, remote_id, url, status, task_id, item, created_at,
				updated_at, decided_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		).run(
			item.source,
			item.externalId,
			item.remoteId,
			item.url,
			item.status,
			item.taskId,
			item.item,
			now,
			now,
			item.status === SyncStatus.Pending ? null : now,
		);
	};

	// The item as the source shows it now.
	const setSyncSnapshot = (
		source: string,
		externalId: string,
		snapshot: { remoteId: string; url: string; item: string },
		now: number,
	): void => {
		db.prepare(
			`UPDATE sync_items SET remote_id = ?, url = ?, item = ?, updated_at = ?
			WHERE source = ? AND external_id = ?`,
		).run(
			snapshot.remoteId,
			snapshot.url,
			snapshot.item,
			now,
			source,
			externalId,
		);
	};

	// The owner's decision (or a match found later); only a pending item changes, so two clicks decide once.
	const decideSyncItem = (
		source: string,
		externalId: string,
		decision: { status: SyncStatus; taskId: string | null },
		now: number,
	): boolean =>
		db
			.prepare(
				`UPDATE sync_items SET status = ?, task_id = ?, decided_at = ?, updated_at = ?
				WHERE source = ? AND external_id = ? AND status = 'pending'`,
			)
			.run(decision.status, decision.taskId, now, now, source, externalId)
			.changes > 0;

	const setSyncClosedNoted = (
		source: string,
		externalId: string,
		at: number | null,
	): void => {
		db.prepare(
			"UPDATE sync_items SET closed_noted_at = ? WHERE source = ? AND external_id = ?",
		).run(at, source, externalId);
	};

	// A suggestion the source no longer lists as open for the owner (closed, or given to someone else); a
	// decided item stays.
	const removePendingSyncItem = (source: string, externalId: string): void => {
		db.prepare(
			"DELETE FROM sync_items WHERE source = ? AND external_id = ? AND status = 'pending'",
		).run(source, externalId);
	};

	return {
		syncItem,
		removePendingSyncItem,
		addSyncItem,
		setSyncSnapshot,
		decideSyncItem,
		setSyncClosedNoted,
		listSyncItems: (source: string) => all("source = ?", source),
		listSyncByStatus: (status: SyncStatus) => all("status = ?", status),
		syncItemOfTask: (taskId: string) => all("task_id = ?", taskId)[0],
	};
};
