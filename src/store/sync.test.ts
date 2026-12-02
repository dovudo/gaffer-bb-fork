import { describe, expect, it } from "vitest";
import { SyncStatus } from "./sync.js";
import { openStore } from "./test-db.js";

const item = (
	externalId: string,
	status = SyncStatus.Pending,
	taskId: string | null = null,
) => ({
	source: "linear",
	externalId,
	remoteId: `uuid-${externalId}`,
	url: `https://linear.app/x/issue/${externalId}`,
	status,
	taskId,
	item: "{}",
});

describe("sync items", () => {
	it("decides a pending item once and remembers a dismissal", () => {
		const store = openStore();

		store.addSyncItem(item("TRA-1"), 5);
		expect(
			store.decideSyncItem(
				"linear",
				"TRA-1",
				{ status: SyncStatus.Dismissed, taskId: null },
				6,
			),
		).toBe(true);
		expect(
			store.decideSyncItem(
				"linear",
				"TRA-1",
				{ status: SyncStatus.Linked, taskId: null },
				7,
			),
		).toBe(false);
		store.removePendingSyncItem("linear", "TRA-1");
		expect(store.syncItem("linear", "TRA-1")).toMatchObject({
			status: SyncStatus.Dismissed,
			decidedAt: 6,
		});
	});

	it("keeps a link when its task is deleted, without the task", () => {
		const store = openStore();
		const project = store.createProject({
			prefix: "TP",
			name: "ExampleProject",
		});
		const task = store.createTask({ projectId: project.id, title: "TRA-2: x" });

		store.addSyncItem(item("TRA-2", SyncStatus.Linked, task.id), 5);
		expect(store.syncItemOfTask(task.id)?.externalId).toBe("TRA-2");
		store.deleteTask(task.id);
		expect(store.syncItem("linear", "TRA-2")).toMatchObject({
			status: SyncStatus.Linked,
			taskId: null,
		});
	});

	it("removes only pending items and lists by status", () => {
		const store = openStore();

		store.addSyncItem(item("TRA-3"), 5);
		store.addSyncItem(item("TRA-4", SyncStatus.Dismissed), 5);
		store.addSyncItem(item("TRA-3", SyncStatus.Dismissed), 6);
		expect(
			store.listSyncByStatus(SyncStatus.Pending).map((row) => row.externalId),
		).toEqual(["TRA-3"]);
		store.removePendingSyncItem("linear", "TRA-3");
		store.removePendingSyncItem("linear", "TRA-4");
		expect(store.listSyncItems("linear").map((row) => row.externalId)).toEqual([
			"TRA-4",
		]);
	});
});
