import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { ensureCoreTask } from "../engine/index.js";
import { archiveProject, unarchiveProject } from "./archive.js";
import { createProject } from "./create.js";
import { deleteProject } from "./delete.js";
import { derivePrefixOf } from "./prefix.js";
import { renameProject } from "./rename.js";
import { type ManageDeps, ManageRefusal } from "./types.js";

const setup = () => {
	const test = createTestBoard();
	const project = test.store.createProject({
		prefix: "OLD",
		name: "Old",
		bbProjectId: "proj_old",
	});
	const deps = (): ManageDeps => ({
		store: test.store,
		engine: test.ports.engine,
	});
	const fresh = () => test.store.getProject(project.id) ?? project;
	// A task of the project whose core task sits in `stage`.
	const taskIn = async (stage: string) => {
		const task = test.store.createTask({ projectId: project.id, title: "t" });
		const coreId = await ensureCoreTask(test.engine, task.id);

		test.fake.enter(coreId, stage);

		return task;
	};

	return { ...test, project, deps, fresh, taskIn };
};

describe("archiveProject", () => {
	it("archives an idle project and keeps its tasks", async () => {
		const test = setup();
		const task = await test.taskIn("backlog");
		const result = await archiveProject(test.deps(), test.project, false);

		expect(result).toMatchObject({ ok: true, changed: true });
		expect(test.fresh().archivedAt).not.toBeNull();
		expect(test.store.getTaskById(task.id)).toBeDefined();
	});

	it.each(["claiming", "building", "verifying"])(
		"refuses while a task runs in %s, naming it, and --force archives anyway",
		async (stage) => {
			const test = setup();
			const task = await test.taskIn(stage);
			const refused = await archiveProject(test.deps(), test.project, false);

			expect(refused).toMatchObject({ ok: false, code: ManageRefusal.Busy });
			expect(!refused.ok && refused.message).toContain(task.key);
			expect(!refused.ok && refused.message).toContain("--force");
			expect(test.fresh().archivedAt).toBeNull();

			expect(
				await archiveProject(test.deps(), test.project, true),
			).toMatchObject({ ok: true, changed: true });
			expect(test.fresh().archivedAt).not.toBeNull();
		},
	);

	it("is not stopped by a task parked with a person", async () => {
		const test = setup();

		await test.taskIn("review");

		expect(
			await archiveProject(test.deps(), test.project, false),
		).toMatchObject({ ok: true, changed: true });
	});

	it("is idempotent", async () => {
		const test = setup();

		await archiveProject(test.deps(), test.project, false);

		expect(
			await archiveProject(test.deps(), test.fresh(), false),
		).toMatchObject({ ok: true, changed: false });
	});

	it("refuses a project with tasks while the engine starts, but not an empty one", async () => {
		const test = setup();

		test.state.up = false;
		expect(
			await archiveProject(test.deps(), test.project, false),
		).toMatchObject({ ok: true });

		const other = setup();

		await other.taskIn("backlog");
		other.state.up = false;
		expect(
			await archiveProject(other.deps(), other.project, false),
		).toMatchObject({ ok: false, code: ManageRefusal.EngineStarting });
	});
});

describe("unarchiveProject", () => {
	it("restores an archived project", async () => {
		const test = setup();

		await archiveProject(test.deps(), test.project, false);

		expect(unarchiveProject(test.deps(), test.fresh())).toMatchObject({
			ok: true,
			changed: true,
		});
		expect(test.fresh().archivedAt).toBeNull();
		expect(unarchiveProject(test.deps(), test.fresh())).toMatchObject({
			ok: true,
			changed: false,
		});
	});
});

describe("deleteProject", () => {
	it("refuses a project that is not archived", () => {
		const test = setup();

		expect(deleteProject(test.deps(), test.project)).toMatchObject({
			ok: false,
			code: ManageRefusal.NotArchived,
		});
		expect(test.store.getProject(test.project.id)).toBeDefined();
	});

	it("refuses an archived project with tasks, naming how many", async () => {
		const test = setup();

		await test.taskIn("done");
		await test.taskIn("canceled");
		await archiveProject(test.deps(), test.project, true);

		const result = deleteProject(test.deps(), test.fresh());

		expect(result).toMatchObject({ ok: false, code: ManageRefusal.HasTasks });
		expect(!result.ok && result.message).toContain("2 tasks");
		expect(test.store.getProject(test.project.id)).toBeDefined();
	});

	it("deletes an archived project with no tasks", async () => {
		const test = setup();

		await archiveProject(test.deps(), test.project, false);

		expect(deleteProject(test.deps(), test.fresh())).toEqual({ ok: true });
		expect(test.store.getProject(test.project.id)).toBeUndefined();
	});
});

describe("renameProject", () => {
	it("renames, trims, keeps the prefix and the bb project", () => {
		const test = setup();
		const result = renameProject(test.deps(), test.project, "  Newer  ");

		expect(result).toMatchObject({
			ok: true,
			changed: true,
			project: { name: "Newer", prefix: "OLD", bbProjectId: "proj_old" },
		});
	});

	it("refuses an empty or a very long name and changes nothing for the same name", () => {
		const test = setup();

		for (const name of ["", "   ", "x".repeat(101)]) {
			expect(renameProject(test.deps(), test.project, name)).toMatchObject({
				ok: false,
				code: ManageRefusal.BadName,
			});
		}

		expect(renameProject(test.deps(), test.project, "Old")).toMatchObject({
			ok: true,
			changed: false,
		});
		expect(test.fresh().name).toBe("Old");
	});
});

describe("createProject", () => {
	it("derives the prefix from the name, upper-cases a given one, and trims the name", () => {
		const test = setup();
		const derived = createProject(test.deps(), {
			name: " Big Thing ",
			bbProjectId: "proj_1",
		});
		const given = createProject(test.deps(), {
			name: "Other",
			prefix: "oth2",
			bbProjectId: "proj_2",
		});

		expect(derived).toMatchObject({
			ok: true,
			project: { prefix: "BIGTHING", name: "Big Thing", bbProjectId: "proj_1" },
		});
		expect(given).toMatchObject({ ok: true, project: { prefix: "OTH2" } });
	});

	it.each(["1x", "A-B", "TOOLONGPREFIX1"])(
		"refuses the prefix %s",
		(prefix) => {
			const test = setup();

			expect(
				createProject(test.deps(), {
					name: "X",
					prefix,
					bbProjectId: "proj_1",
				}),
			).toMatchObject({ ok: false, code: ManageRefusal.BadPrefix });
		},
	);

	it("refuses an empty name, a name without a usable prefix and a taken prefix", () => {
		const test = setup();
		const make = (name: string, prefix?: string) =>
			createProject(test.deps(), { name, prefix, bbProjectId: "proj_1" });

		expect(make("  ")).toMatchObject({ code: ManageRefusal.BadName });
		expect(make("---")).toMatchObject({ code: ManageRefusal.BadPrefix });
		expect(make("Again", "old")).toMatchObject({
			code: ManageRefusal.PrefixTaken,
		});
	});
});

describe("derivePrefixOf", () => {
	it("derives or gives null", () => {
		expect(derivePrefixOf("My Great Project")).toBe("MYGREATPRO");
		expect(derivePrefixOf("42 things")).toBe("P42THINGS");
		expect(derivePrefixOf("---")).toBeNull();
	});
});
