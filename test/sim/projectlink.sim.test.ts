import { afterEach, describe, expect, it, vi } from "vitest";
import { createE2e, type E2e } from "./e2e-world.js";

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

const link = (bbProject: string, project = "ABC") =>
	w.cli.run(
		[
			"project",
			"link",
			"--project",
			project,
			"--bb-project",
			bbProject,
			"--json",
		],
		{},
	);

const body = async (run: ReturnType<typeof link>) =>
	JSON.parse((await run).stdout ?? "null");

const linked = () => w.store.getProject(w.project.id)?.bbProjectId;

describe("project link", () => {
	it("links a project that is idle and the next task is spawned in the new bb project", async () => {
		await world();

		const result = await body(link("proj_server"));

		expect(result).toMatchObject({ changed: true, warning: null });
		expect(linked()).toBe("proj_server");

		const key = w.task("After the link").key;

		await w.act(key, "start");

		expect(w.stageOf(key)).toBe("building");
		expect(w.fake.spawned).toHaveLength(1);
		expect(w.fake.spawned[0]).toMatchObject({ projectId: "proj_server" });
	});

	it("is refused while a task of the project is running, and the running task keeps its project", async () => {
		await world();
		const key = w.task("Running").key;

		await w.act(key, "start");
		expect(w.stageOf(key)).toBe("building");

		const refused = await body(link("proj_server"));

		expect(refused).toMatchObject({
			ok: false,
			error: { code: "project_busy", message: expect.stringContaining(key) },
		});
		expect(linked()).toBe("bb-project-1");
		await expect(
			w.board.projectLink({
				tracker: w.project.id,
				bbProjectId: "proj_server",
			}),
		).rejects.toThrow(key);
		expect(linked()).toBe("bb-project-1");
	});

	it("is allowed again once the task has left the running stages", async () => {
		await world();
		const key = w.task("Parked").key;

		await w.act(key, "start");
		w.agentCommit(key);
		await w.agentIdle(key, 1000);
		expect(w.stageOf(key)).toBe("pr_open");

		expect(await body(link("proj_server"))).toMatchObject({ changed: true });
		expect(linked()).toBe("proj_server");
	});

	it("is refused for an unknown project", async () => {
		await world();

		expect(await body(link("proj_server", "NOPE"))).toMatchObject({
			ok: false,
			error: { code: "project_not_found" },
		});
		await expect(
			w.board.projectLink({ tracker: "NOPE", bbProjectId: "proj_server" }),
		).rejects.toThrow("project NOPE not found");
		expect(linked()).toBe("bb-project-1");
	});

	it("is refused for something that is not a bb project id, and for a bb project bb cannot read", async () => {
		await world();

		expect(await body(link("personal"))).toMatchObject({
			ok: false,
			error: { code: "invalid_bb_project" },
		});
		expect(await body(link("proj_gone"))).toMatchObject({
			ok: false,
			error: { code: "bb_project_unreadable" },
		});
		expect(linked()).toBe("bb-project-1");
	});

	it("is idempotent: the same link twice leaves one change", async () => {
		await world();

		expect(await body(link("proj_server"))).toMatchObject({ changed: true });
		expect(await body(link("proj_server"))).toMatchObject({
			changed: false,
			project: { bbProjectId: "proj_server" },
		});
		expect(linked()).toBe("proj_server");
		await expect(
			w.board.projectLink({ tracker: "ABC", bbProjectId: "proj_server" }),
		).resolves.toMatchObject({ changed: false });
	});
});

describe("a machine without a source in the linked bb project", () => {
	it("parks the task in needs_human with the command that repairs it, and spawns nothing", async () => {
		await world(undefined, { machineId: SERVER });
		const key = w.task("On the server").key;

		await w.act(key, "start");

		expect(w.stageOf(key)).toBe("needs_human");
		expect(w.dataOf(key).reason).toContain(
			"bb gaffer-bb project link --project ABC --bb-project <proj_id>",
		);
		expect(w.dataOf(key).reason).toContain(SERVER);
		expect(w.dataOf(key).reason).toContain("bb-project-1");
		expect(w.fake.spawned).toHaveLength(0);
		expect(w.execCalls.filter((call) => call.args[0] === "worktree")).toEqual(
			[],
		);
		expect(w.systemOf(key).join("\n")).toContain("project link");
	});

	it("runs after the project is linked to a bb project that has a source there", async () => {
		await world(undefined, { machineId: SERVER });
		const key = w.task("On the server").key;

		await w.act(key, "start");
		expect(w.stageOf(key)).toBe("needs_human");

		expect(await body(link("proj_server"))).toMatchObject({
			changed: true,
			warning: null,
		});

		const retried = await w.act(key, "retry");

		expect(retried.ok).toBe(true);
		expect(w.stageOf(key)).toBe("building");
		expect(w.fake.spawned).toHaveLength(1);
		expect(w.fake.spawned[0]).toMatchObject({ projectId: "proj_server" });
	});

	it("is not triggered for a project without a machine", async () => {
		await world();
		const key = w.task("Local").key;

		await w.act(key, "start");

		expect(w.stageOf(key)).toBe("building");
		expect(w.fake.spawned).toHaveLength(1);
	});

	it("linking to a bb project without a source on the machine still works but warns", async () => {
		await world(
			{ "bb-project-1": [SERVER], proj_laptop: ["host_laptop"] },
			{ machineId: SERVER },
		);

		const result = await body(link("proj_laptop"));

		expect(result.changed).toBe(true);
		expect(result.warning).toContain("project link");
		expect(result.warning).toContain(SERVER);
	});
});
