import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const other = store.createProject({ prefix: "XYZ", name: "Other" });
	const version = store.addFlowVersion(project.id, "{}");
	const task = store.createTask({ projectId: project.id, title: "a" });

	return { store, project, other, version, task };
};

describe("flow migrations", () => {
	it("adds, replaces and removes a task's intent", () => {
		const { store, project, version, task } = setup();
		const next = store.addFlowVersion(project.id, "{}");

		expect(store.flowMigrationOf(task.id)).toBeUndefined();
		expect(store.addFlowMigration(task.id, version.id, 3)).toMatchObject({
			taskId: task.id,
			flowVersionId: version.id,
			expectedCounter: 3,
		});
		store.addFlowMigration(task.id, next.id, 5);
		expect(store.flowMigrationOf(task.id)).toMatchObject({
			flowVersionId: next.id,
			expectedCounter: 5,
		});

		store.removeFlowMigration(task.id);
		expect(store.flowMigrationOf(task.id)).toBeUndefined();
	});

	it("lists intents by project and all of them", () => {
		const { store, other, version, task } = setup();
		const foreign = store.addFlowVersion(other.id, "{}");
		const elsewhere = store.createTask({ projectId: other.id, title: "b" });
		store.addFlowMigration(task.id, version.id, 1);
		store.addFlowMigration(elsewhere.id, foreign.id, 2);

		expect(
			store.projectFlowMigrations(other.id).map((row) => row.taskId),
		).toEqual([elsewhere.id]);
		expect(
			store
				.allFlowMigrations()
				.map((row) => row.taskId)
				.sort(),
		).toEqual([task.id, elsewhere.id].sort());
	});

	it("goes with its task", () => {
		const { store, version, task } = setup();
		store.addFlowMigration(task.id, version.id, 1);

		store.deleteTask(task.id);

		expect(store.allFlowMigrations()).toEqual([]);
	});
});
