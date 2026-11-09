import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";

describe("projects", () => {
	it("creates, reads and lists projects", () => {
		const store = openStore();
		const project = store.createProject({ prefix: "GAF", name: "Gaffer" });

		expect(project).toMatchObject({
			prefix: "GAF",
			name: "Gaffer",
			nextTaskNumber: 1,
			bbProjectId: null,
		});
		expect(store.getProject(project.id)).toEqual(project);
		expect(store.getProjectByPrefix("gaf")).toEqual(project);
		expect(store.getProject("missing")).toBeUndefined();
		expect(store.listProjects()).toEqual([project]);
	});

	it("re-points a project at another bb project", () => {
		const store = openStore();
		const project = store.createProject({
			prefix: "GAF",
			name: "x",
			bbProjectId: "proj_old",
		});
		const other = store.createProject({ prefix: "OTH", name: "y" });

		expect(store.setBbProjectId(project.id, "proj_new")?.bbProjectId).toBe(
			"proj_new",
		);
		expect(store.getProject(project.id)?.bbProjectId).toBe("proj_new");
		expect(store.getProject(other.id)?.bbProjectId).toBeNull();
		expect(store.setBbProjectId("missing", "proj_new")).toBeUndefined();
	});

	it("rejects lowercase and duplicate prefixes", () => {
		const store = openStore();

		expect(() => store.createProject({ prefix: "gaf", name: "x" })).toThrow();
		store.createProject({ prefix: "GAF", name: "x" });
		expect(() => store.createProject({ prefix: "GAF", name: "y" })).toThrow();
	});

	it("stores the bb project id and deletes with tasks", () => {
		const store = openStore();
		const project = store.createProject({
			prefix: "GAF",
			name: "x",
			bbProjectId: "bbp",
		});
		const task = store.createTask({ projectId: project.id, title: "t" });

		expect(project.bbProjectId).toBe("bbp");
		expect(store.deleteProject(project.id)).toBe(true);
		expect(store.deleteProject(project.id)).toBe(false);
		expect(store.getTaskById(task.id)).toBeUndefined();
	});
});
