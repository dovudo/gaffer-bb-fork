import { describe, expect, it } from "vitest";
import { openStore } from "../store/test-db.js";
import { storeProjects } from "./projects.js";

const signal = new AbortController().signal;

const setup = (bbProjectId?: string) => {
	const store = openStore();
	const project = store.createProject({
		prefix: "ABC",
		name: "Abc",
		...(bbProjectId ? { bbProjectId } : {}),
	});
	const task = store.createTask({ projectId: project.id, title: "one" });

	return { store, task };
};

describe("storeProjects", () => {
	it("asks bb for the linked project's path", async () => {
		const { store, task } = setup("bb1");
		const projects = storeProjects(store, async (id) => `/src/${id}`);

		expect(await projects.locate(task.id, signal)).toEqual({
			key: "ABC-1",
			prefix: "ABC",
			repoPath: "/src/bb1",
		});
	});

	it("returns no path without a linked project", async () => {
		const { store, task } = setup();
		const projects = storeProjects(store, async () => "/never");

		expect((await projects.locate(task.id, signal)).repoPath).toBeNull();
	});

	it("throws for an unknown task", async () => {
		const projects = storeProjects(openStore(), async () => null);

		await expect(projects.locate("gone", signal)).rejects.toThrow(
			"task gone not found",
		);
	});

	it("throws when the task's project is gone", async () => {
		const { store, task } = setup();
		const projects = storeProjects(
			{ getTaskById: store.getTaskById, getProject: () => undefined },
			async () => null,
		);

		await expect(projects.locate(task.id, signal)).rejects.toThrow(
			`project of task ${task.id} not found`,
		);
	});
});
