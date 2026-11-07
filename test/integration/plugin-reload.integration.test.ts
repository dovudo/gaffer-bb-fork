import { afterEach, describe, expect, it } from "vitest";
import { applyFlowVersion, type Engine } from "../../src/engine/index.js";
import { LiveStatus, type Store } from "../../src/store/index.js";
import { openStore } from "../../src/store/test-db.js";
import { ApplyMode } from "../../src/versions/index.js";
import { fakeContext } from "../fakes/context.js";
import { pluginInstance } from "../fakes/plugin-instance.js";
import { SECURITY_SPEC } from "../fixtures/version-specs.js";

afterEach(() => {
	globalThis.gafferBbFlow = undefined;
	globalThis.gafferBbRegistrar = undefined;
});

// A task with a working thread, so `cancel` (stop-then) stops it through the running load's threads.
const cancelRun = async (store: Store, engine: Engine) => {
	const project = store.listProjects()[0];
	const task = store.createTask({ projectId: project?.id ?? "", title: "t" });
	store.attachThread({
		taskId: task.id,
		threadId: `thr-${task.id}`,
		presetName: "p",
		title: "t",
	});
	store.setLiveStatus(`thr-${task.id}`, LiveStatus.Working);

	return engine.flow.effects.cancel?.run(fakeContext({ taskId: task.id }));
};

const loaded = async (store: Store) => {
	const instance = pluginInstance(store);
	await instance.plugin.load();

	return { ...instance, engine: await instance.plugin.build() };
};

describe("a plugin reload during versions", () => {
	it("lets a paused apply of the old load finish first, then runs the new load's ports", async () => {
		const store = openStore();
		const project = store.createProject({ prefix: "ABC", name: "Demo" });
		const old = await loaded(store);
		let release = () => {};
		const held = old.engine.versions.serialize(
			project.id,
			() =>
				new Promise<void>((resolve) => {
					release = resolve;
				}),
		);
		const applied = applyFlowVersion(
			old.engine,
			project.id,
			SECURITY_SPEC,
			ApplyMode.Drain,
		);
		const fresh = pluginInstance(store);
		const reload = fresh.plugin.load();

		await new Promise((resolve) => setTimeout(resolve, 10));
		release();
		await Promise.all([held, applied, reload]);
		const engine = await fresh.plugin.build();

		expect(engine.flow).toBe(old.engine.flow);
		expect(engine.flow.stages.security).toBeDefined();
		const flowVersionId = store.latestFlowVersion(project.id)?.id ?? null;
		const secure = engine.flow.effects.secure;

		expect(
			await secure?.run(fakeContext({ taskId: "x", flowVersionId })),
		).toEqual({
			goto: "security",
		});
		await cancelRun(store, engine);
		expect(fresh.threads.stopped).toHaveLength(1);
		expect(old.threads.stopped).toEqual([]);
	});

	it("refreshes with the newest load's ports when an old engine applies", async () => {
		const store = openStore();
		const project = store.createProject({ prefix: "ABC", name: "Demo" });
		const old = await loaded(store);
		const fresh = await loaded(store);

		expect(
			await applyFlowVersion(
				old.engine,
				project.id,
				SECURITY_SPEC,
				ApplyMode.Drain,
			),
		).toMatchObject({ ok: true });
		expect(Object.hasOwn(old.engine.flow.effects, "secure")).toBe(true);
		await cancelRun(store, old.engine);

		expect(fresh.threads.stopped).toHaveLength(1);
		expect(old.threads.stopped).toEqual([]);
	});
});
