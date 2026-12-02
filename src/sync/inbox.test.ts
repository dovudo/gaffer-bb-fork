import { describe, expect, it } from "vitest";
import { syncDeps } from "../../test/fakes/sync-deps.js";
import { SyncStatus } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { PREVIEW_LIMIT } from "./types.js";

const world = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "TP", name: "ExampleProject" });

	return { store, project, ...syncDeps(store) };
};

describe("the Inbox's suggestions", () => {
	it("carry the issue's description, cut for a preview", async () => {
		const w = world();
		const [long, empty] = w.linear.world.issues;

		if (!long || !empty) {
			throw new Error("fixture has too few issues");
		}

		long.description = `${"word ".repeat(400)}tail`;
		empty.description = null;
		await w.service.run();

		const items = (await w.service.inbox()).items;
		const shown = (identifier: string) =>
			items.find((item) => item.identifier === identifier)?.description;

		expect(shown(long.identifier)?.endsWith("…")).toBe(true);
		expect(shown(long.identifier)?.length).toBeLessThanOrEqual(
			PREVIEW_LIMIT + 1,
		);
		expect(shown(empty.identifier)).toBe("");
	});

	it("link to a task made since the sync that names the issue, instead of a second task", async () => {
		const w = world();

		await w.service.run();

		const made = w.store.createTask({
			projectId: w.project.id,
			title: "Started by hand",
			description: "see TRA-101",
		});
		const decided = await w.service.accept(["TRA-101"], null);

		expect(decided).toEqual({
			accepted: [{ identifier: "TRA-101", key: made.key }],
			dismissed: [],
			failed: [],
		});
		expect(w.store.listTasks()).toHaveLength(1);
		expect(w.store.syncItem("linear", "TRA-101")).toMatchObject({
			status: SyncStatus.Linked,
			taskId: made.id,
		});
	});
});
