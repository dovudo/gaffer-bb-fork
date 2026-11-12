import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { HealthState, projectHealth } from "../project-health/index.js";
import { CommentKind } from "../store/index.js";
import type { BbProjectSource } from "./types.js";

// A board whose bb knows the projects in `bb` (an Error value: bb answers 404) and whose clock is `clock`.
const setup = (bb: Record<string, string[] | Error> = {}) => {
	const test = createTestBoard();
	const clock = { now: 0 };
	const calls: string[] = [];
	const listed: { value: BbProjectSource[] | Error; calls: number } = {
		value: [],
		calls: 0,
	};
	const sourceHosts = async (bbProjectId: string) => {
		calls.push(bbProjectId);

		const found = bb[bbProjectId];

		if (found === undefined || found instanceof Error) {
			throw found ?? new Error("HTTP 404: Project not found");
		}

		return found;
	};

	test.ports.now = () => clock.now;
	test.ports.sourceHosts = sourceHosts;
	test.ports.health = projectHealth({
		sourceHosts,
		machineOf: (projectId) => test.store.getSettings(projectId).machineId,
		now: () => clock.now,
	});
	test.ports.bbProjects = async () => {
		listed.calls += 1;

		if (listed.value instanceof Error) {
			throw listed.value;
		}

		return listed.value;
	};
	test.ports.hostNames = async () => new Map([["host_srv", "Server"]]);

	return { ...test, clock, calls, listed };
};

const ids = async (test: ReturnType<typeof setup>, includeArchived?: boolean) =>
	(await test.handlers.projects({ includeArchived })).map(
		(item) => item.prefix,
	);

describe("projects: health, archive and colours", () => {
	it("reports each project's health and the colour index among all projects", async () => {
		const test = setup({ proj_gone: new Error("HTTP 404: Project not found") });

		test.store.createProject({
			prefix: "ZED",
			name: "Zed",
			bbProjectId: "proj_gone",
		});

		const [, first, second] = await test.handlers.projects({});

		expect(first).toMatchObject({ prefix: "ABC", colorIndex: 0, taskCount: 0 });
		expect(first?.health?.state).toBe(HealthState.BbMissing);
		expect(second).toMatchObject({ prefix: "ZED", colorIndex: 1 });
		expect(second?.health?.detail).toContain("project link --project ZED");
	});

	it("colours projects by the order they were created, so a new project never recolours another", async () => {
		const test = setup();
		const before = (await test.handlers.projects({})).find(
			(item) => item.prefix === "ABC",
		)?.colorIndex;

		// A real project is made seconds later; the clock has millisecond steps, so wait one.
		await new Promise((resolve) => setTimeout(resolve, 5));
		// Later and alphabetically first: it takes the next colour, ABC keeps its own.
		test.store.createProject({ prefix: "AAA", name: "Newer" });
		const after = await test.handlers.projects({});

		expect(after.find((item) => item.prefix === "ABC")?.colorIndex).toBe(
			before,
		);
		expect(
			after.find((item) => item.prefix === "AAA")?.colorIndex,
		).toBeGreaterThan(before ?? 0);
	});

	it("leaves health off without a health service", async () => {
		const test = setup();

		delete test.ports.health;

		expect((await test.handlers.projects({}))[1]).not.toHaveProperty("health");
	});

	it("hides archived projects unless asked, and keeps the colours of the others", async () => {
		const test = setup();
		const mid = test.store.createProject({ prefix: "MID", name: "Mid" });

		test.store.createProject({ prefix: "ZED", name: "Zed" });
		await test.handlers.projectArchive({ tracker: mid.id, archived: true });

		expect(await ids(test)).toEqual(["ALL", "ABC", "ZED"]);
		expect(await ids(test, true)).toEqual(["ALL", "ABC", "MID", "ZED"]);

		const shown = await test.handlers.projects({});

		expect(shown.find((item) => item.prefix === "ZED")?.colorIndex).toBe(2);

		const all = await test.handlers.projects({ includeArchived: true });
		const archived = all.find((item) => item.prefix === "MID");

		expect(archived).toMatchObject({ archived: true, colorIndex: 1 });
		expect(archived).not.toHaveProperty("health");
	});

	it("counts every task of a project, closed ones too", async () => {
		const test = setup();

		test.addTask("one");
		test.addTask("two");

		expect((await test.handlers.projects({}))[1]?.taskCount).toBe(2);
	});

	it("asks bb for a project's health once a minute across calls", async () => {
		const test = setup({ bb: ["host_x"] });

		test.store.setBbProjectId(test.projectId, "bb");
		await test.handlers.projects({});
		await test.handlers.projects({});
		test.clock.now = 60_000;
		await test.handlers.projects({});

		expect(test.calls).toEqual(["bb", "bb"]);
	});
});

describe("archive hides a project from the all-projects views", () => {
	it("leaves its tasks out of the all board, layout and activity, but not out of its own board", async () => {
		const test = setup();
		const other = test.store.createProject({ prefix: "OTH", name: "Other" });
		const mine = test.addTask("mine");
		const theirs = test.store.createTask({
			projectId: other.id,
			title: "theirs",
		});

		for (const task of [mine, theirs]) {
			test.store.addComment({
				taskId: task.id,
				kind: CommentKind.User,
				authorName: "You",
				body: `note on ${task.key}`,
			});
		}

		await test.handlers.projectArchive({ tracker: other.id, archived: true });

		const all = await test.handlers.board({ trackerId: "all" });
		const own = await test.handlers.board({ trackerId: other.id });

		expect(all.map((row) => row.key)).toEqual([mine.key]);
		expect(own.map((row) => row.key)).toEqual([theirs.key]);
		expect(
			test.handlers
				.activity({ trackerId: "all" })
				.map((event) => event.taskKey),
		).toEqual([mine.key]);

		await test.handlers.projectArchive({ tracker: other.id, archived: false });

		expect(
			(await test.handlers.board({ trackerId: "all" })).map((row) => row.key),
		).toEqual([mine.key, theirs.key]);
		expect(test.handlers.activity({ trackerId: "all" })).toHaveLength(2);
	});
});

describe("archive refuses new work", () => {
	it("create and planCreate name the project and the way back", async () => {
		const test = setup();

		await test.handlers.projectArchive({
			tracker: test.projectId,
			archived: true,
		});

		await expect(
			test.handlers.create({ tracker: test.projectId, title: "x" }),
		).rejects.toThrow("project ABC is archived");
		await expect(
			test.handlers.planCreate({ tracker: test.projectId, goal: "g" }),
		).rejects.toThrow("project ABC is archived");
		expect(test.store.listTasks()).toHaveLength(0);

		await test.handlers.projectArchive({
			tracker: test.projectId,
			archived: false,
		});

		expect(
			(await test.handlers.create({ tracker: test.projectId, title: "x" })).task
				.key,
		).toBe("ABC-1");
	});
});

describe("project management RPCs", () => {
	it("finds the project by id or prefix and throws a clear message for another", async () => {
		const test = setup();

		await expect(
			test.handlers.projectRename({ tracker: "abc", name: "Renamed" }),
		).resolves.toEqual({ changed: true, name: "Renamed" });
		await expect(
			test.handlers.projectRename({ tracker: "NOPE", name: "x" }),
		).rejects.toThrow("Gaffer: project NOPE not found");
	});

	it("refuses to rename to nothing", async () => {
		const test = setup();

		await expect(
			test.handlers.projectRename({ tracker: test.projectId, name: " " }),
		).rejects.toThrow("1 to 100 characters");
	});

	it("announces a change and stays quiet when nothing changed", async () => {
		const test = setup();
		const before = test.published.length;

		await test.handlers.projectArchive({
			tracker: test.projectId,
			archived: false,
		});
		expect(test.published).toHaveLength(before);

		await test.handlers.projectArchive({
			tracker: test.projectId,
			archived: true,
		});
		expect(test.published).toHaveLength(before + 1);
	});

	it("deletes only an archived project without tasks", async () => {
		const test = setup();
		const empty = test.store.createProject({ prefix: "EMP", name: "Empty" });

		await expect(
			test.handlers.projectDelete({ tracker: empty.id }),
		).rejects.toThrow("not archived");
		await test.handlers.projectArchive({ tracker: empty.id, archived: true });
		await expect(
			test.handlers.projectDelete({ tracker: empty.id }),
		).resolves.toEqual({ deleted: "EMP" });
		expect(test.store.getProject(empty.id)).toBeUndefined();

		test.addTask("kept");
		await test.handlers.projectArchive({
			tracker: test.projectId,
			archived: true,
		});
		await expect(
			test.handlers.projectDelete({ tracker: test.projectId }),
		).rejects.toThrow("1 task");
		expect(test.store.getProject(test.projectId)).toBeDefined();
	});

	it("archives with a task at work only with force", async () => {
		const test = setup();

		await test.taskIn("work", "building");

		await expect(
			test.handlers.projectArchive({ tracker: test.projectId, archived: true }),
		).rejects.toThrow("tasks at work");
		await expect(
			test.handlers.projectArchive({
				tracker: test.projectId,
				archived: true,
				force: true,
			}),
		).resolves.toEqual({ changed: true });
	});

	it("the all tracker is refused by every one of them", async () => {
		const test = setup();

		expect(() =>
			test.handlers.projectArchive({ tracker: "all", archived: true }),
		).toThrow("pick a specific project");
		expect(() =>
			test.handlers.projectRename({ tracker: "all", name: "x" }),
		).toThrow("pick a specific project");
		expect(() => test.handlers.projectDelete({ tracker: "all" })).toThrow(
			"pick a specific project",
		);
	});
});

describe("projectCreate", () => {
	it("creates a project in a readable bb project, deriving the prefix", async () => {
		const test = setup({ proj_new: ["host_x"] });
		const created = await test.handlers.projectCreate({
			name: "Big Thing",
			bbProjectId: "proj_new",
		});

		expect(created).toMatchObject({ prefix: "BIGTHING", name: "Big Thing" });
		expect(test.store.getProjectByPrefix("BIGTHING")?.bbProjectId).toBe(
			"proj_new",
		);
	});

	it.each(["1x", "bad-prefix", "TOOLONGPREFIX1"])(
		"refuses the prefix %s and creates nothing",
		async (prefix) => {
			const test = setup({ proj_new: ["host_x"] });

			await expect(
				test.handlers.projectCreate({
					name: "X",
					prefix,
					bbProjectId: "proj_new",
				}),
			).rejects.toThrow("Gaffer: invalid prefix");
			expect(test.store.listProjects()).toHaveLength(1);
		},
	);

	it("refuses a taken prefix, an empty name, a bb id that is not one and a bb project bb cannot read", async () => {
		const test = setup({ proj_new: ["host_x"] });
		const make = (input: {
			name: string;
			prefix?: string;
			bbProjectId: string;
		}) => test.handlers.projectCreate(input);

		await expect(
			make({ name: "X", prefix: "abc", bbProjectId: "proj_new" }),
		).rejects.toThrow("already exists");
		await expect(make({ name: " ", bbProjectId: "proj_new" })).rejects.toThrow(
			"name is empty",
		);
		await expect(make({ name: "X", bbProjectId: "personal" })).rejects.toThrow(
			"not a bb project id",
		);
		await expect(make({ name: "X", bbProjectId: "proj_gone" })).rejects.toThrow(
			"could not be read",
		);
		expect(test.store.listProjects()).toHaveLength(1);
	});
});

describe("bbProjects", () => {
	const projects: BbProjectSource[] = [
		{
			id: "proj_a",
			name: "Alpha",
			sources: [
				{ hostId: "host_laptop", path: "/a", isDefault: false },
				{ hostId: "host_srv", path: "/srv/a", isDefault: true },
			],
		},
		{ id: "proj_b", name: "Beta", sources: [] },
	];

	it("lists the default source with its host name, and a project without sources", async () => {
		const test = setup();

		test.listed.value = projects;

		expect(await test.handlers.bbProjects()).toEqual([
			{
				id: "proj_a",
				name: "Alpha",
				sourcePath: "/srv/a",
				hostId: "host_srv",
				hostName: "Server",
			},
			{
				id: "proj_b",
				name: "Beta",
				sourcePath: null,
				hostId: null,
				hostName: null,
			},
		]);
	});

	it("is read from bb once per 30 s, and a failure is neither kept nor hidden", async () => {
		const test = setup();

		test.listed.value = new Error("bb is down");
		await expect(test.handlers.bbProjects()).rejects.toThrow(
			"could not list bb projects: bb is down",
		);

		test.listed.value = projects;
		await test.handlers.bbProjects();
		test.clock.now = 29_999;
		await test.handlers.bbProjects();

		expect(test.listed.calls).toBe(2);

		test.clock.now = 30_000;
		await test.handlers.bbProjects();

		expect(test.listed.calls).toBe(3);
	});

	it("says it is unavailable when the plugin has no lookup", async () => {
		const test = setup();

		delete test.ports.bbProjects;

		await expect(test.handlers.bbProjects()).rejects.toThrow("unavailable");
	});
});
