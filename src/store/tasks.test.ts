import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";
import { Priority, Stage } from "./types.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "GAF", name: "Gaffer" });

	return { store, project };
};

describe("tasks", () => {
	it("numbers tasks per project and builds keys", () => {
		const { store, project } = setup();
		const other = store.createProject({ prefix: "OTH", name: "Other" });
		const first = store.createTask({ projectId: project.id, title: "one" });
		const second = store.createTask({ projectId: project.id, title: "two" });
		const third = store.createTask({ projectId: other.id, title: "three" });

		expect([first.key, second.key, third.key]).toEqual([
			"GAF-1",
			"GAF-2",
			"OTH-1",
		]);
		expect(first).toMatchObject({
			stage: Stage.Backlog,
			priority: Priority.None,
			description: "",
			parentTaskId: null,
		});
		expect(second.position).toBeGreaterThan(first.position);
		expect(store.getProject(project.id)?.nextTaskNumber).toBe(3);
	});

	it("gets by id and by key", () => {
		const { store, project } = setup();
		const task = store.createTask({ projectId: project.id, title: "one" });

		expect(store.getTaskById(task.id)).toEqual(task);
		expect(store.getTaskByKey("gaf-1")).toEqual(task);
		expect(store.getTaskByKey("GAF-9")).toBeUndefined();
		expect(store.getTaskByKey("nonsense")).toBeUndefined();
	});

	it("rejects unknown projects and empty titles", () => {
		const { store, project } = setup();

		expect(() => store.createTask({ projectId: "nope", title: "t" })).toThrow(
			"Project not found",
		);
		expect(() =>
			store.createTask({ projectId: project.id, title: " " }),
		).toThrow();
	});

	it("filters by project, stage and search", () => {
		const { store, project } = setup();
		const other = store.createProject({ prefix: "OTH", name: "Other" });
		const alpha = store.createTask({
			projectId: project.id,
			title: "Alpha",
			description: "needle inside",
		});
		const beta = store.createTask({ projectId: project.id, title: "Beta" });
		const gamma = store.createTask({ projectId: other.id, title: "Gamma" });

		store.setStage(beta.id, Stage.Todo);

		expect(store.listTasks().length).toBe(3);
		expect(store.listTasks({ projectId: other.id })).toEqual([gamma]);
		expect(store.listTasks({ stage: Stage.Todo }).map((t) => t.id)).toEqual([
			beta.id,
		]);
		expect(store.listTasks({ search: "needle" }).map((t) => t.id)).toEqual([
			alpha.id,
		]);
		expect(store.listTasks({ search: "beta" }).map((t) => t.id)).toEqual([
			beta.id,
		]);
	});

	it("updates fields and sets stage", () => {
		const { store, project } = setup();
		const parent = store.createTask({ projectId: project.id, title: "p" });
		const task = store.createTask({ projectId: project.id, title: "t" });
		const updated = store.updateTask(task.id, {
			title: "new",
			priority: Priority.High,
			parentTaskId: parent.id,
			position: 42,
		});

		expect(updated).toMatchObject({
			title: "new",
			priority: "high",
			parentTaskId: parent.id,
			position: 42,
		});
		expect(store.updateTask(task.id, { parentTaskId: null }).parentTaskId).toBe(
			null,
		);
		expect(store.updateTask(task.id, {}).title).toBe("new");
		expect(store.setStage(task.id, Stage.Review).stage).toBe("review");
		expect(() => store.updateTask("missing", { title: "x" })).toThrow();
		expect(() => store.setStage("missing", Stage.Done)).toThrow();
	});

	it("deletes tasks with comments, labels, threads and core link", () => {
		const { store, project } = setup();
		const task = store.createTask({ projectId: project.id, title: "t" });

		store.addComment({
			taskId: task.id,
			kind: "user",
			authorName: "me",
			body: "hi",
		});
		store.addLabel(task.id, "bug");
		store.attachThread({
			taskId: task.id,
			threadId: "thr_1",
			presetName: "p",
			title: "t",
		});
		store.linkCoreTask(task.id, "core-1");

		expect(store.deleteTask(task.id)).toBe(true);
		expect(store.deleteTask(task.id)).toBe(false);
		expect(store.listComments(task.id)).toEqual([]);
		expect(store.listTaskLabels(task.id)).toEqual([]);
		expect(store.getThread("thr_1")).toBeUndefined();
		expect(store.getCoreTask(task.id)).toBeUndefined();
		expect(store.listProjectLabels(project.id)).toEqual(["bug"]);
	});
});
