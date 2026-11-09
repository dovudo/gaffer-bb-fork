import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { ensureCoreTask } from "../engine/index.js";
import { linkProject } from "./link.js";
import { type LinkDeps, LinkRefusal } from "./types.js";

const setup = (sourceHosts?: LinkDeps["sourceHosts"]) => {
	const test = createTestBoard();
	const project = test.store.createProject({
		prefix: "TPOPS",
		name: "Ops",
		bbProjectId: "proj_personal",
	});
	const deps = (): LinkDeps => ({
		store: test.store,
		engine: test.ports.engine,
		...(sourceHosts ? { sourceHosts } : {}),
	});
	const link = (bbProjectId: string) =>
		linkProject(deps(), project, bbProjectId);

	return { ...test, project, link, deps };
};

// A task of the project whose core task sits in `stage`.
const taskOf = async (test: ReturnType<typeof setup>, stage: string) => {
	const task = test.store.createTask({
		projectId: test.project.id,
		title: "work",
	});
	const coreId = await ensureCoreTask(test.engine, task.id);

	test.fake.enter(coreId, stage);

	return { task, coreId };
};

const current = (test: ReturnType<typeof setup>) =>
	test.store.getProject(test.project.id)?.bbProjectId;

describe("linkProject", () => {
	it("re-points a project without tasks at the new bb project", async () => {
		const test = setup();
		const result = await test.link("proj_server");

		expect(result).toMatchObject({
			ok: true,
			changed: true,
			warning: null,
			project: { bbProjectId: "proj_server" },
		});
		expect(current(test)).toBe("proj_server");
	});

	it("is idempotent: the same link again changes nothing and succeeds", async () => {
		const test = setup();

		await test.link("proj_server");
		await taskOf(test, "building");

		expect(
			await linkProject(
				test.deps(),
				{ ...test.project, bbProjectId: "proj_server" },
				"proj_server",
			),
		).toMatchObject({ ok: true, changed: false });
		expect(current(test)).toBe("proj_server");
	});

	it.each(["personal", "proj", "proj_", "proj bad", "PROJ_x", ""])(
		"refuses %j as a bb project id",
		async (id) => {
			const test = setup();
			const result = await test.link(id);

			expect(result).toMatchObject({ ok: false, code: LinkRefusal.BadId });
			expect(current(test)).toBe("proj_personal");
		},
	);

	it("refuses while a task is in a running stage and names it", async () => {
		const test = setup();
		const { task } = await taskOf(test, "building");
		const result = await test.link("proj_server");

		expect(result).toMatchObject({ ok: false, code: LinkRefusal.Busy });
		expect(result.ok === false && result.message).toContain(task.key);
		expect(current(test)).toBe("proj_personal");
	});

	it.each(["claiming", "building", "verifying"])(
		"refuses while a task is in the running stage %s",
		async (stage) => {
			const test = setup();

			const { coreId } = await taskOf(test, stage);
			const core = test.fake.tasks.get(coreId);

			// The stage alone says it runs: no effect is started in it.
			if (core) {
				core.effectName = null;
			}

			expect(await test.link("proj_server")).toMatchObject({
				ok: false,
				code: LinkRefusal.Busy,
			});
			expect(current(test)).toBe("proj_personal");
		},
	);

	it("refuses while an effect runs, even in a parked stage", async () => {
		const test = setup();
		const { coreId } = await taskOf(test, "review");
		const core = test.fake.tasks.get(coreId);

		if (core) {
			core.effectName = "approve";
		}

		expect(await test.link("proj_server")).toMatchObject({
			ok: false,
			code: LinkRefusal.Busy,
		});
	});

	it.each(["backlog", "todo", "review", "needs_human", "done", "canceled"])(
		"allows the link while a task is parked in %s",
		async (stage) => {
			const test = setup();

			await taskOf(test, stage);

			expect(await test.link("proj_server")).toMatchObject({
				ok: true,
				changed: true,
			});
		},
	);

	it("refuses a project with tasks while the engine starts", async () => {
		const test = setup();

		await taskOf(test, "backlog");
		test.state.up = false;

		expect(await test.link("proj_server")).toMatchObject({
			ok: false,
			code: LinkRefusal.EngineStarting,
		});
		expect(current(test)).toBe("proj_personal");
	});

	it("links a project without tasks while the engine starts", async () => {
		const test = setup();

		test.state.up = false;

		expect(await test.link("proj_server")).toMatchObject({ ok: true });
	});

	it("refuses a bb project that bb cannot read", async () => {
		const test = setup(async () => {
			throw new Error("project not found");
		});
		const result = await test.link("proj_missing");

		expect(result).toMatchObject({ ok: false, code: LinkRefusal.Unreadable });
		expect(result.ok === false && result.message).toContain(
			"project not found",
		);
		expect(current(test)).toBe("proj_personal");
	});

	it("warns, but links, when the project's machine has no source there", async () => {
		const test = setup(async () => ["host_other"]);

		test.store.updateSettings(test.project.id, { machineId: "host_server" });
		const result = await test.link("proj_server");

		expect(result).toMatchObject({ ok: true, changed: true });
		expect(result.ok && result.warning).toContain("project link");
		expect(result.ok && result.warning).toContain("host_server");
		expect(current(test)).toBe("proj_server");
	});

	it("gives no warning when the machine has a source in the new bb project", async () => {
		const test = setup(async () => ["host_server"]);

		test.store.updateSettings(test.project.id, { machineId: "host_server" });

		expect(await test.link("proj_server")).toMatchObject({
			ok: true,
			warning: null,
		});
	});
});
