import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";

describe("core tasks", () => {
	it("links, relinks and finds by either id", () => {
		const store = openStore();
		const project = store.createProject({ prefix: "GAF", name: "x" });
		const task = store.createTask({ projectId: project.id, title: "a" });

		expect(store.getCoreTask(task.id)).toBeUndefined();
		store.linkCoreTask(task.id, "core-1");
		expect(store.getCoreTask(task.id)).toEqual({
			taskId: task.id,
			coreTaskId: "core-1",
		});
		store.linkCoreTask(task.id, "core-2");
		expect(store.findByCoreTask("core-2")?.taskId).toBe(task.id);
		expect(store.findByCoreTask("core-1")).toBeUndefined();
	});

	it("rejects links to unknown tasks", () => {
		const store = openStore();

		expect(() => store.linkCoreTask("missing", "core-1")).toThrow();
	});
});
