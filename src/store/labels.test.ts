import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";

describe("labels", () => {
	it("adds labels once per project and lists them", () => {
		const store = openStore();
		const project = store.createProject({ prefix: "GAF", name: "x" });
		const first = store.createTask({ projectId: project.id, title: "a" });
		const second = store.createTask({ projectId: project.id, title: "b" });

		store.addLabel(first.id, "bug");
		store.addLabel(first.id, "bug");
		store.addLabel(first.id, "ui");
		store.addLabel(second.id, "bug");

		expect(store.listTaskLabels(first.id)).toEqual(["bug", "ui"]);
		expect(store.listTaskLabels(second.id)).toEqual(["bug"]);
		expect(store.listProjectLabels(project.id)).toEqual(["bug", "ui"]);
	});

	it("removes a label from one task only", () => {
		const store = openStore();
		const project = store.createProject({ prefix: "GAF", name: "x" });
		const first = store.createTask({ projectId: project.id, title: "a" });
		const second = store.createTask({ projectId: project.id, title: "b" });

		store.addLabel(first.id, "bug");
		store.addLabel(second.id, "bug");

		expect(store.removeLabel(first.id, "bug")).toBe(true);
		expect(store.removeLabel(first.id, "bug")).toBe(false);
		expect(store.listTaskLabels(first.id)).toEqual([]);
		expect(store.listTaskLabels(second.id)).toEqual(["bug"]);
	});

	it("rejects empty names", () => {
		const store = openStore();
		const project = store.createProject({ prefix: "GAF", name: "x" });
		const task = store.createTask({ projectId: project.id, title: "a" });

		expect(() => store.addLabel(task.id, "  ")).toThrow();
	});
});
