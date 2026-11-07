import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ensureCoreTask } from "../../src/engine/index.js";
import { openStore } from "../../src/store/test-db.js";
import { V1_SPEC } from "../fixtures/version-specs.js";
import { startPluginCore } from "../support/plugin-core.js";

const store = openStore();
const projectA = store.createProject({ prefix: "AAA", name: "Versioned" });
const projectB = store.createProject({ prefix: "BBB", name: "Built-in" });
store.addFlowVersion(projectA.id, JSON.stringify(V1_SPEC));
const started = await startPluginCore(store);
const { engine, run } = started;

beforeAll(() => {
	expect(engine.flow.stages.backlog?.onEnter).toBe("enter");
});

afterAll(async () => {
	await run.stop();
	globalThis.gafferBbFlow = undefined;
});

const settled = async (coreTaskId: string) => {
	await vi.waitFor(
		async () => {
			const task = await engine.core.getTask(coreTaskId);
			expect(task?.effectName).toBeNull();
		},
		{ timeout: 20_000, interval: 100 },
	);

	return engine.core.getTask(coreTaskId);
};

// Real core, production registration: V1 (stored in A before the core started) makes backlog's onEnter `enter`.
describe("enter on a real core", () => {
	it("launches enter for a built-in task in backlog, which returns {}", async () => {
		const task = store.createTask({ projectId: projectB.id, title: "plain" });
		const coreTaskId = await ensureCoreTask(engine, task.id);
		const created = await engine.core.getTask(coreTaskId);

		expect(created).toMatchObject({ counter: 2, effectName: "enter" });

		expect(await settled(coreTaskId)).toMatchObject({
			stageName: "backlog",
			counter: 2,
			effectState: null,
			lastError: null,
			data: { taskId: task.id, flowVersionId: null },
		});
		expect(store.listComments(task.id)).toEqual([]);
	}, 30_000);

	it("runs V1's welcome for a task pinned to V1", async () => {
		const task = store.createTask({ projectId: projectA.id, title: "pinned" });
		const coreTaskId = await ensureCoreTask(engine, task.id);

		expect(await settled(coreTaskId)).toMatchObject({
			stageName: "backlog",
			counter: 2,
			lastError: null,
		});
		expect(store.listComments(task.id).map((comment) => comment.body)).toEqual([
			"Gaffer: entered backlog",
		]);
	}, 30_000);
});
