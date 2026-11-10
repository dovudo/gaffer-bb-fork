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

describe("archived projects (ADR 0058)", () => {
	const two = () => {
		const store = openStore();
		const keep = store.createProject({ prefix: "KEEP", name: "Keep" });
		const old = store.createProject({ prefix: "OLD", name: "Old" });

		return { store, keep, old };
	};

	it("starts active and archives and restores without losing anything", () => {
		const { store, old } = two();
		const task = store.createTask({ projectId: old.id, title: "t" });

		expect(old.archivedAt).toBeNull();
		expect(
			store.setArchivedAt(old.id, "2026-11-10T00:00:00.000Z"),
		).toMatchObject({ archivedAt: "2026-11-10T00:00:00.000Z" });
		expect(store.getTaskById(task.id)?.title).toBe("t");
		expect(store.setArchivedAt(old.id, null)?.archivedAt).toBeNull();
		expect(store.setArchivedAt("missing", null)).toBeUndefined();
	});

	it("listProjects stays complete while listActiveProjects leaves the archived out", () => {
		const { store, keep, old } = two();

		store.setArchivedAt(old.id, "now");

		expect(store.listProjects().map((item) => item.prefix)).toEqual([
			"KEEP",
			"OLD",
		]);
		expect(store.listActiveProjects().map((item) => item.id)).toEqual([
			keep.id,
		]);
	});

	it("filters tasks of archived projects out on request only", () => {
		const { store, keep, old } = two();

		store.createTask({ projectId: keep.id, title: "k" });
		store.createTask({ projectId: old.id, title: "o" });
		store.setArchivedAt(old.id, "now");

		// The order of two tasks made in the same millisecond is not specified: compare as a set.
		expect(
			store
				.listTasks()
				.map((task) => task.title)
				.sort(),
		).toEqual(["k", "o"]);
		expect(
			store.listTasks({ activeProjects: true }).map((task) => task.title),
		).toEqual(["k"]);
		expect(
			store.listTasks({ projectId: old.id, activeProjects: true }),
		).toEqual([]);
	});

	it("renames a project and keeps its prefix", () => {
		const { store, old } = two();

		expect(store.renameProject(old.id, "Older")).toMatchObject({
			name: "Older",
			prefix: "OLD",
		});
		expect(store.renameProject("missing", "x")).toBeUndefined();
	});

	it("refuses new work for an archived project only", () => {
		const { store, keep, old } = two();

		store.setArchivedAt(old.id, "now");

		expect(() => store.assertNotArchived(old.id)).toThrow(
			"project OLD is archived",
		);
		expect(() => store.assertNotArchived(keep.id)).not.toThrow();
		expect(() => store.assertNotArchived("missing")).not.toThrow();
	});
});
