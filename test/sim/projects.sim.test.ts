import { afterEach, describe, expect, it, vi } from "vitest";
import { archiveProject } from "../../src/project-manage/index.js";
import { CommentKind } from "../../src/store/index.js";
import { intakeWorld } from "../fakes/intake-world.js";
import { createE2e, type E2e, MINUTE } from "./e2e-world.js";

// Real git in every scenario, as in the other simulations.
vi.setConfig({ testTimeout: 30_000 });

let w: E2e;

afterEach(() => w?.cleanup());

const SERVER = "host_server";

// The project ABC is linked to "bb-project-1". `sources` says where each bb project has a source.
const world = async (
	sources: Record<string, string[]> = {
		"bb-project-1": ["host_laptop"],
		proj_server: [SERVER],
	},
	settings: Record<string, unknown> = {},
) => {
	w = createE2e({ sources, settings });
	// The notifier only records where tasks stand on its first pass; start from an empty board.
	await w.pass();
};

const cli = async (...argv: string[]) => {
	const result = await w.cli.run([...argv, "--json"], {});

	return JSON.parse(result.stdout ?? "null");
};

const abc = async () =>
	(await w.board.projects({ includeArchived: true })).find(
		(item) => item.prefix === "ABC",
	);

const healthOf = async () => (await abc())?.health;

const other = () =>
	w.store.createProject({
		prefix: "OTH",
		name: "Other",
		bbProjectId: "proj_server",
	});

describe("project health", () => {
	it("is ok when bb reads the project, and no machine is set", async () => {
		await world();

		expect(await healthOf()).toEqual({ state: "ok", detail: null });
	});

	it("is no_source_on_machine, with the repair, at once when the machine is set to one without a source", async () => {
		await world();
		await healthOf();
		w.store.updateSettings(w.project.id, { machineId: SERVER });

		const health = await healthOf();

		expect(health?.state).toBe("no_source_on_machine");
		expect(health?.detail).toContain(SERVER);
		expect(health?.detail).toContain("project link --project ABC");
	});

	it("is bb_missing for a deleted bb project, and the 60 s cache holds the old answer until it expires", async () => {
		await world();
		expect((await healthOf())?.state).toBe("ok");

		delete w.world.sources["bb-project-1"];
		w.world.now += MINUTE - 1;
		expect((await healthOf())?.state).toBe("ok");

		w.world.now += 1;

		const health = await healthOf();

		expect(health?.state).toBe("bb_missing");
		expect(health?.detail).toContain("bb-project-1");
		expect(health?.detail).toContain(
			"bb gaffer-bb project link --project ABC --bb-project <proj_id>",
		);
	});

	it("is unknown, never bb_missing, during a bb outage, and recovers after the cache expires", async () => {
		await world();
		w.world.sourcesDown = "fetch failed";

		const down = await healthOf();

		expect(down?.state).toBe("unknown");
		expect(down?.detail).toContain("fetch failed");

		w.world.sourcesDown = null;
		expect((await healthOf())?.state).toBe("unknown");
		w.world.now += MINUTE;
		expect((await healthOf())?.state).toBe("ok");
	});

	it("shows in `project list` and sees a project that has been relinked at once", async () => {
		await world();
		delete w.world.sources["bb-project-1"];

		const row = async () =>
			(await cli("project", "list")).projects.find(
				(item: { prefix: string }) => item.prefix === "ABC",
			);

		expect((await row()).health.state).toBe("bb_missing");
		expect(
			await cli(
				"project",
				"link",
				"--project",
				"ABC",
				"--bb-project",
				"proj_server",
			),
		).toMatchObject({ changed: true });
		expect((await row()).health.state).toBe("ok");
	});
});

describe("archive", () => {
	it("hides the project from the projects RPC, the all board and the activity, keeps its tasks, and restore brings everything back", async () => {
		await world();
		const mine = w.task("Mine");
		const oth = other();
		const theirs = w.store.createTask({ projectId: oth.id, title: "Theirs" });

		w.userComment(mine.key, "note on mine");
		w.store.addComment({
			taskId: theirs.id,
			kind: CommentKind.User,
			authorName: "You",
			body: "note on theirs",
		});

		expect(await cli("project", "archive", "OTH")).toMatchObject({
			changed: true,
		});

		const visible = (await w.board.projects({})).map((item) => item.prefix);
		const all = await w.board.board({ trackerId: "all" });

		expect(visible).toEqual(["ALL", "ABC"]);
		expect(
			(await w.board.projects({ includeArchived: true })).map(
				(item) => item.prefix,
			),
		).toEqual(["ALL", "ABC", "OTH"]);
		expect(all.map((row) => row.key)).toEqual([mine.key]);
		expect(
			w.board.activity({ trackerId: "all" }).map((event) => event.taskKey),
		).toEqual([mine.key]);
		expect(w.store.getTaskById(theirs.id)).toBeDefined();
		expect(
			(await w.board.board({ trackerId: oth.id })).map((row) => row.key),
		).toEqual([theirs.key]);

		await cli("project", "unarchive", "OTH");

		expect((await w.board.projects({})).map((item) => item.prefix)).toEqual([
			"ALL",
			"ABC",
			"OTH",
		]);
		expect(
			(await w.board.board({ trackerId: "all" })).map((row) => row.key),
		).toEqual([mine.key, theirs.key]);
	});

	it("refuses create (RPC and CLI) and planCreate for an archived project, and accepts them after the restore", async () => {
		await world();
		await cli("project", "archive", "ABC");

		await expect(
			w.board.create({ tracker: w.project.id, title: "x" }),
		).rejects.toThrow("project ABC is archived");
		await expect(
			w.board.planCreate({ tracker: w.project.id, goal: "g" }),
		).rejects.toThrow("project ABC is archived");
		expect(
			await cli("create", "--project", "ABC", "--title", "x"),
		).toMatchObject({ ok: false });
		expect(w.store.listTasks()).toEqual([]);

		await cli("project", "unarchive", "ABC");

		expect(
			(await w.board.create({ tracker: w.project.id, title: "x" })).task.key,
		).toBe("ABC-1");
	});

	it("refuses intakeStart for an archived project", async () => {
		const intake = intakeWorld();

		await archiveProject(
			{ store: intake.store, engine: () => null },
			intake.project,
			false,
		);

		await expect(
			intake.service.start({ tracker: intake.project.id, text: "A task" }),
		).rejects.toThrow("project ABC is archived");
		expect(intake.store.listIntakeSessions()).toEqual([]);
	});

	it("is refused while a task is running, names it, and --force archives while the task keeps working", async () => {
		await world();
		const key = w.task("Running").key;

		await w.act(key, "start");
		expect(w.stageOf(key)).toBe("building");

		expect(await cli("project", "archive", "ABC")).toMatchObject({
			ok: false,
			error: { code: "project_busy", message: expect.stringContaining(key) },
		});
		expect((await abc())?.archived).toBe(false);
		await expect(
			w.board.projectArchive({ tracker: "ABC", archived: true }),
		).rejects.toThrow(key);

		expect(await cli("project", "archive", "ABC", "--force")).toMatchObject({
			changed: true,
		});
		expect((await abc())?.archived).toBe(true);

		// The engine keeps running the task that was already working.
		w.agentCommit(key);
		await w.agentIdle(key, 1000);
		expect(w.stageOf(key)).toBe("pr_open");
	});

	it("is not refused for a project whose tasks all wait on a person", async () => {
		await world();
		const key = w.task("Waiting").key;

		await w.act(key, "start");
		w.agentCommit(key);
		await w.agentIdle(key, 1000);
		expect(w.stageOf(key)).toBe("pr_open");

		expect(await cli("project", "archive", "ABC")).toMatchObject({
			changed: true,
		});
	});
});

describe("the scheduler and an archived project", () => {
	it("does not start a dependent task of an archived project, keeps its mark, and starts it after the restore", async () => {
		await world();
		const first = w.task("First").key;
		const second = w.task("Second").key;

		await w.board.relate({ from: first, kind: "blocks", to: second });
		w.store.setAutostart(w.taskOf(second).id, true);

		await w.act(first, "start");
		w.agentCommit(first);
		await w.agentIdle(first, 1000);
		expect(w.stageOf(first)).toBe("pr_open");

		expect(await cli("project", "archive", "ABC")).toMatchObject({
			changed: true,
		});

		w.mergePr(first);
		expect((await w.act(first, "checkPr")).ok).toBe(true);
		await w.settle();
		await w.time(MINUTE);

		expect(w.stageOf(first)).toBe("done");
		expect(w.stageOf(second)).toBe("backlog");
		expect(w.store.autostartTasks().map((task) => task.key)).toEqual([second]);
		expect(w.fake.spawned.some((input) => input.title.startsWith(second))).toBe(
			false,
		);

		await cli("project", "unarchive", "ABC");
		await w.settle();

		expect(w.stageOf(second)).toBe("building");
		expect(w.store.autostartTasks()).toEqual([]);
	});

	it("keeps starting the dependent tasks of a project that is not archived", async () => {
		await world();
		const first = w.task("First").key;
		const second = w.task("Second").key;

		await w.board.relate({ from: first, kind: "blocks", to: second });
		w.store.setAutostart(w.taskOf(second).id, true);
		await w.act(first, "start");
		w.agentCommit(first);
		await w.agentIdle(first, 1000);
		w.mergePr(first);
		await w.act(first, "checkPr");
		await w.settle();

		expect(w.stageOf(second)).toBe("building");
	});
});

describe("delete, rename and create", () => {
	it("deletes only an archived project that has no tasks, and leaves the bb project alone", async () => {
		await world();
		const empty = w.store.createProject({
			prefix: "EMP",
			name: "Empty",
			bbProjectId: "proj_server",
		});

		expect(await cli("project", "delete", "EMP")).toMatchObject({
			ok: false,
			error: { code: "project_not_archived" },
		});
		await cli("project", "archive", "EMP");
		expect(await cli("project", "delete", "EMP")).toEqual({ deleted: "EMP" });
		expect(w.store.getProject(empty.id)).toBeUndefined();
		expect(w.world.sources).toHaveProperty("proj_server");

		w.task("Kept");
		await cli("project", "archive", "ABC", "--force");
		expect(await cli("project", "delete", "ABC")).toMatchObject({
			ok: false,
			error: {
				code: "project_has_tasks",
				message: expect.stringContaining("1 task"),
			},
		});
		expect(w.store.getProject(w.project.id)).toBeDefined();
	});

	it("renames from the CLI and the RPC, keeping the prefix and the task keys", async () => {
		await world();
		const key = w.task("A task").key;

		expect(
			await cli("project", "rename", "ABC", "--name", "Renamed"),
		).toMatchObject({ project: { name: "Renamed", prefix: "ABC" } });
		await expect(
			w.board.projectRename({ tracker: w.project.id, name: "Again" }),
		).resolves.toEqual({ changed: true, name: "Again" });
		expect(w.store.getTaskById(w.taskOf(key).id)?.key).toBe(key);
		expect((await abc())?.projectName).toBe("Again");
	});

	it("creates a project through the RPC for a bb project bb can read, deriving the prefix", async () => {
		await world();

		const created = await w.board.projectCreate({
			name: "Server Ops",
			bbProjectId: "proj_server",
		});

		expect(created).toMatchObject({ prefix: "SERVEROPS", name: "Server Ops" });
		expect(w.store.getProjectByPrefix("SERVEROPS")?.bbProjectId).toBe(
			"proj_server",
		);
		expect(
			(await w.board.projects({})).some((item) => item.prefix === "SERVEROPS"),
		).toBe(true);
	});

	it("refuses a bad prefix, a taken one, and a bb project bb cannot read, creating nothing", async () => {
		await world();

		const before = w.store.listProjects().length;

		await expect(
			w.board.projectCreate({
				name: "X",
				prefix: "9bad",
				bbProjectId: "proj_server",
			}),
		).rejects.toThrow("invalid prefix: 9BAD");
		await expect(
			w.board.projectCreate({
				name: "X",
				prefix: "abc",
				bbProjectId: "proj_server",
			}),
		).rejects.toThrow("already exists");
		await expect(
			w.board.projectCreate({ name: "X", bbProjectId: "proj_gone" }),
		).rejects.toThrow("could not be read");
		expect(w.store.listProjects()).toHaveLength(before);
	});

	it("lists the bb projects with their host, cached for 30 s", async () => {
		await world();
		w.world.bbProjects = [
			{
				id: "proj_a",
				name: "Alpha",
				sources: [{ hostId: "host_laptop", path: "/a", isDefault: true }],
			},
		];

		expect(await w.board.bbProjects()).toEqual([
			{
				id: "proj_a",
				name: "Alpha",
				sourcePath: "/a",
				hostId: "host_laptop",
				hostName: "host_laptop",
			},
		]);

		w.world.bbProjects = [];
		w.world.now += 29_999;
		expect(await w.board.bbProjects()).toHaveLength(1);
		w.world.now += 1;
		expect(await w.board.bbProjects()).toHaveLength(0);
	});
});
