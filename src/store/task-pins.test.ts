import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const other = store.createProject({ prefix: "XYZ", name: "Other" });

	return { store, project, other };
};

describe("task pins", () => {
	it("pins a new task to its project's latest version, null before any", () => {
		const { store, project, other } = setup();
		const before = store.createTask({ projectId: project.id, title: "a" });
		store.addFlowVersion(project.id, "{}");
		const latest = store.addFlowVersion(project.id, "{}");
		const after = store.createTask({ projectId: project.id, title: "b" });
		const elsewhere = store.createTask({ projectId: other.id, title: "c" });

		expect(store.taskFlowVersion(before.id)).toBeNull();
		expect(store.taskFlowVersion(after.id)).toBe(latest.id);
		expect(store.taskFlowVersion(elsewhere.id)).toBeNull();
	});

	it("re-pins, accepts null, and throws for an unknown task", () => {
		const { store, project } = setup();
		const version = store.addFlowVersion(project.id, "{}");
		const task = store.createTask({ projectId: project.id, title: "a" });

		store.setTaskFlowVersion(task.id, null);
		expect(store.taskFlowVersion(task.id)).toBeNull();
		store.setTaskFlowVersion(task.id, version.id);
		expect(store.taskFlowVersion(task.id)).toBe(version.id);
		expect(() => store.taskFlowVersion("missing")).toThrow(
			"Task not found: missing",
		);
	});

	it("lists the project's pins with task keys", () => {
		const { store, project, other } = setup();
		const first = store.createTask({ projectId: project.id, title: "a" });
		const version = store.addFlowVersion(project.id, "{}");
		const second = store.createTask({ projectId: project.id, title: "b" });
		store.createTask({ projectId: other.id, title: "c" });

		expect(store.taskPins(project.id)).toEqual([
			{ taskId: first.id, key: "ABC-1", flowVersionId: null },
			{ taskId: second.id, key: "ABC-2", flowVersionId: version.id },
		]);
	});
});
