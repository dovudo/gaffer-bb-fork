import { afterAll, describe, expect, it, vi } from "vitest";
import {
	applyFlowVersion,
	callEffect,
	ensureCoreTask,
} from "../../src/engine/index.js";
import { openStore } from "../../src/store/test-db.js";
import { ApplyMode } from "../../src/versions/index.js";
import {
	NO_TODO_SPEC,
	SECURITY_SPEC,
	V1_SPEC,
} from "../fixtures/version-specs.js";
import { startPluginCore } from "../support/plugin-core.js";

const store = openStore();
const projectA = store.createProject({ prefix: "AAA", name: "Migrated" });
const projectC = store.createProject({ prefix: "CCC", name: "Drained" });
const builtIn = store.createTask({ projectId: projectA.id, title: "built-in" });
store.addFlowVersion(projectA.id, JSON.stringify(V1_SPEC));
const pinnedV1 = store.createTask({ projectId: projectA.id, title: "v1" });
const old = store.createTask({ projectId: projectC.id, title: "old" });
const { engine, run } = await startPluginCore(store);

afterAll(async () => {
	await run.stop();
	globalThis.gafferBbFlow = undefined;
});

// Waits until no effect runs, then answers the core task.
const settled = async (taskId: string) => {
	const coreTaskId = await ensureCoreTask(engine, taskId);
	await vi.waitFor(
		async () => {
			expect((await engine.core.getTask(coreTaskId))?.effectName).toBeNull();
		},
		{ timeout: 20_000, interval: 100 },
	);
	const task = await engine.core.getTask(coreTaskId);

	if (!task) {
		throw new Error(`no core task for ${taskId}`);
	}

	return task;
};

describe("flow versions on a real core", () => {
	it("migrates A to a version without todo: displaces and repins", async () => {
		await settled(builtIn.id);
		await settled(pinnedV1.id);
		expect(await callEffect(engine, pinnedV1.id, "plan")).toEqual({ ok: true });
		expect((await settled(pinnedV1.id)).stageName).toBe("todo");
		const before = await settled(builtIn.id);

		const applied = await applyFlowVersion(
			engine,
			projectA.id,
			NO_TODO_SPEC,
			ApplyMode.Migrate,
		);
		const v2 = store.latestFlowVersion(projectA.id)?.id;

		expect(applied).toMatchObject({
			ok: true,
			version: 2,
			migrated: ["AAA-1"],
			displaced: ["AAA-2"],
		});
		expect(await settled(pinnedV1.id)).toMatchObject({
			stageName: "needs_human",
			data: {
				flowVersionId: v2,
				reason: "stage todo was removed in flow version 2",
			},
		});
		expect(await settled(builtIn.id)).toMatchObject({
			stageName: "backlog",
			counter: before.counter + 1,
			data: { flowVersionId: v2 },
		});
		expect(store.taskFlowVersion(builtIn.id)).toBe(v2);
		expect(store.allFlowMigrations()).toEqual([]);

		expect(
			await callEffect(engine, builtIn.id, "start", before.counter),
		).toEqual({ ok: false, reason: "Gaffer: start rejected (stale)" });
		expect(await callEffect(engine, builtIn.id, "cancel")).toEqual({
			ok: true,
		});
		expect((await settled(builtIn.id)).stageName).toBe("canceled");
	}, 60_000);

	it("drains C into a version with a new stage registered after the core started", async () => {
		await settled(old.id);

		const applied = await applyFlowVersion(
			engine,
			projectC.id,
			SECURITY_SPEC,
			ApplyMode.Drain,
		);
		const fresh = store.createTask({ projectId: projectC.id, title: "new" });
		await settled(fresh.id);

		expect(applied).toMatchObject({ ok: true, version: 1, migrated: [] });
		expect(await callEffect(engine, fresh.id, "secure")).toEqual({ ok: true });
		expect((await settled(fresh.id)).stageName).toBe("security");
		expect(await callEffect(engine, old.id, "secure")).toEqual({
			ok: false,
			reason: "Gaffer: secure is not allowed in backlog",
		});
	}, 60_000);
});
