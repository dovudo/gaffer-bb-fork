import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";
import { ensureCoreTask } from "../engine/index.js";
import { projectHealth } from "../project-health/index.js";
import { Stage } from "../store/index.js";

const setup = () => {
	const cli = createTestCli();
	const project = cli.store.createProject({
		prefix: "TPOPS",
		name: "Ops",
		bbProjectId: "proj_ops",
	});
	// A task of the project whose core task sits in `stage`.
	const taskIn = async (stage: string) => {
		const task = cli.store.createTask({ projectId: project.id, title: "t" });
		const coreId = await ensureCoreTask(cli.engine, task.id);

		cli.fake.enter(coreId, stage);

		return task;
	};

	return { ...cli, project, taskIn };
};

const state = (cli: ReturnType<typeof setup>) =>
	cli.store.getProject(cli.project.id)?.archivedAt;

describe("project archive and unarchive", () => {
	it("archives, tells the board, and restores", async () => {
		const cli = setup();
		const archived = await cli.json(["project", "archive", "tpops"]);

		expect(archived.body.project.archivedAt).not.toBeNull();
		expect(archived.body.changed).toBe(true);
		expect(state(cli)).not.toBeNull();
		expect(cli.changes).toHaveLength(1);

		const again = await cli.json(["project", "archive", "TPOPS"]);

		expect(again.body.changed).toBe(false);
		expect(cli.changes).toHaveLength(1);

		const restored = await cli.json(["project", "unarchive", "TPOPS"]);

		expect(restored.body.changed).toBe(true);
		expect(state(cli)).toBeNull();
		expect(cli.changes).toHaveLength(2);
	});

	it("refuses a project with a task at work, naming it and --force, and archives with --force", async () => {
		const cli = setup();
		const task = await cli.taskIn("building");
		const refused = await cli.json(["project", "archive", "TPOPS"]);

		expect(refused.body).toMatchObject({
			ok: false,
			error: {
				code: "project_busy",
				message: expect.stringContaining(task.key),
				hint: expect.stringContaining("--force"),
			},
		});
		expect(state(cli)).toBeNull();

		const forced = await cli.json(["project", "archive", "TPOPS", "--force"]);

		expect(forced.body.changed).toBe(true);
		expect(state(cli)).not.toBeNull();
	});

	it("refuses an unknown project", async () => {
		const cli = setup();

		expect((await cli.json(["project", "archive", "NOPE"])).body).toMatchObject(
			{ ok: false, error: { code: "project_not_found" } },
		);
	});

	it("task create and goal creation refuse an archived project", async () => {
		const cli = setup();

		await cli.run(["project", "archive", "TPOPS"]);

		const created = await cli.json([
			"create",
			"--project",
			"TPOPS",
			"--title",
			"x",
		]);

		expect(created.body).toMatchObject({
			ok: false,
			error: { message: expect.stringContaining("project TPOPS is archived") },
		});
		expect(cli.store.listTasks()).toHaveLength(0);
	});
});

describe("project rename", () => {
	it("renames and keeps the prefix", async () => {
		const cli = setup();
		const renamed = await cli.json([
			"project",
			"rename",
			"TPOPS",
			"--name",
			"Operations",
		]);

		expect(renamed.body.project).toMatchObject({
			name: "Operations",
			prefix: "TPOPS",
		});
		expect(cli.changes).toHaveLength(1);
	});

	it("refuses a blank name", async () => {
		const cli = setup();

		expect(
			(await cli.json(["project", "rename", "TPOPS", "--name", " "])).body,
		).toMatchObject({ ok: false, error: { code: "invalid_name" } });
		expect(cli.store.getProject(cli.project.id)?.name).toBe("Ops");
	});
});

describe("project delete", () => {
	it("refuses a project that is not archived", async () => {
		const cli = setup();
		const refused = await cli.json(["project", "delete", "TPOPS"]);

		expect(refused.body).toMatchObject({
			ok: false,
			error: { code: "project_not_archived" },
		});
		expect(cli.store.getProject(cli.project.id)).toBeDefined();
	});

	it("refuses an archived project that has tasks, naming the count", async () => {
		const cli = setup();

		await cli.taskIn("done");
		await cli.run(["project", "archive", "TPOPS"]);

		const refused = await cli.json(["project", "delete", "TPOPS"]);

		expect(refused.body).toMatchObject({
			ok: false,
			error: {
				code: "project_has_tasks",
				message: expect.stringContaining("1 task"),
			},
		});
		expect(cli.store.getProject(cli.project.id)).toBeDefined();
	});

	it("deletes an archived project with no tasks", async () => {
		const cli = setup();

		await cli.run(["project", "archive", "TPOPS"]);

		const deleted = await cli.json(["project", "delete", "TPOPS"]);

		expect(deleted.body).toEqual({ deleted: "TPOPS" });
		expect(cli.store.getProject(cli.project.id)).toBeUndefined();
	});
});

describe("project list", () => {
	it("shows state, health and open tasks, and leaves archived projects out without --all", async () => {
		const cli = setup();

		await cli.taskIn("building");
		cli.store.setStage((await cli.taskIn("done")).id, Stage.Done);
		cli.store.createProject({ prefix: "OLD", name: "Old" });
		cli.store.setArchivedAt(
			cli.store.getProjectByPrefix("OLD")?.id ?? "",
			"now",
		);

		const listed = await cli.json(["project", "list"]);
		const everything = await cli.json(["project", "list", "--all"]);
		const text = (await cli.run(["project", "list", "--all"])).stdout ?? "";

		expect(
			listed.body.projects.map((item: { prefix: string }) => item.prefix),
		).toEqual(["ABC", "TPOPS"]);
		expect(
			everything.body.projects.find(
				(item: { prefix: string }) => item.prefix === "TPOPS",
			),
		).toMatchObject({ state: "active", openTasks: 1, health: null });
		expect(text).toContain("OLD");
		expect(text).toContain("archived");
		expect(text).toMatch(/TPOPS\s+Ops\s+active\s+-\s+1\s+proj_ops/);
	});

	it("shows health when the plugin wires it, and bb_missing only for a clear 404", async () => {
		const cli = setup();

		cli.store.createProject({
			prefix: "DOWN",
			name: "Down",
			bbProjectId: "proj_down",
		});
		cli.store.createProject({
			prefix: "GONE",
			name: "Gone",
			bbProjectId: "proj_gone",
		});

		const health = projectHealth({
			sourceHosts: async (id) => {
				if (id === "proj_gone") {
					throw new Error("HTTP 404: Project not found");
				}

				if (id === "proj_down") {
					throw new Error("fetch failed");
				}

				return ["host_x"];
			},
			machineOf: () => null,
			now: () => 0,
		});
		const { cliSpec } = await import("./index.js");
		const spec = cliSpec({
			store: cli.store,
			engine: () => cli.engine,
			threads: cli.threads,
			readFile: async () => "",
			changed: () => {},
			engineStatus: () => ({ ready: true, message: null }),
			health,
		});
		const listed = JSON.parse(
			(await spec.run(["project", "list", "--json"], {})).stdout ?? "null",
		);
		const stateOf = (prefix: string) =>
			listed.projects.find((item: { prefix: string }) => item.prefix === prefix)
				?.health?.state;

		expect(stateOf("TPOPS")).toBe("ok");
		expect(stateOf("GONE")).toBe("bb_missing");
		expect(stateOf("DOWN")).toBe("unknown");
	});
});
