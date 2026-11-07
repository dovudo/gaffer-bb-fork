import { afterEach, describe, expect, it, vi } from "vitest";
import {
	applyFlowVersion,
	callEffect,
	migrateFlow,
} from "../../src/engine/index.js";
import {
	reconcileAll,
	reconcileProject,
} from "../../src/engine/reconcile-all.js";
import { ApplyMode } from "../../src/versions/index.js";
import { createVersionedEngine } from "../fakes/versioned-engine.js";
import { addVersion, idleTaskIn, liveCore } from "../fakes/versioned-tasks.js";
import { LABEL_SPEC, NO_TODO_SPEC } from "../fixtures/version-specs.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

// A built-in task idle in backlog and the NO_TODO version it is about to move to.
const setup = async () => {
	current = createVersionedEngine();
	const test = current;
	const { task, coreTaskId } = await idleTaskIn(test, "backlog");
	const core = liveCore(test, coreTaskId);
	const counter = core.counter;
	const apply = () =>
		applyFlowVersion(
			test.engine,
			test.project.id,
			NO_TODO_SPEC,
			ApplyMode.Migrate,
		);

	return { test, task, coreTaskId, core, counter, apply };
};

describe("migration recovery", () => {
	it("keeps the intent when the call throws before acceptance; a restart resolves it", async () => {
		const { test, task, core, counter, apply } = await setup();
		test.fake.hooks.onBeforeCall(() => {
			throw new Error("core down");
		});

		expect(await apply()).toMatchObject({ unfinished: [task.key] });
		expect(test.store.flowMigrationOf(task.id)?.expectedCounter).toBe(counter);
		expect(await callEffect(test.engine, task.id, "start")).toEqual({
			ok: false,
			reason: "Gaffer: start waits for a flow migration; run migrateFlow",
		});

		test.fake.hooks.onBeforeCall(undefined);
		const restarted = createVersionedEngine({ db: test.db, fake: test.fake });
		await reconcileAll(restarted.engine);

		expect(restarted.store.flowMigrationOf(task.id)).toBeUndefined();
		expect(core).toMatchObject({ effectName: "repin", counter: counter + 1 });
		expect(restarted.store.taskFlowVersion(task.id)).toBe(
			core.data.flowVersionId,
		);
	});

	it("finishes an accepted call whose answer was lost without a second call", async () => {
		const { test, task, core, counter, apply } = await setup();
		const call = test.fake.core.call;
		const spy = vi
			.spyOn(test.fake.core, "call")
			.mockImplementationOnce(async (...args) => {
				await call(...args);
				throw new Error("answer lost");
			});

		expect(await apply()).toMatchObject({ unfinished: [task.key] });
		expect(await migrateFlow(test.engine, test.project.id)).toMatchObject({
			unfinished: [],
		});
		expect(spy).toHaveBeenCalledTimes(1);
		expect(core.counter).toBe(counter + 1);
		expect(test.store.taskFlowVersion(task.id)).toBe(core.data.flowVersionId);
		expect(test.store.flowMigrationOf(task.id)).toBeUndefined();
	});

	it("writes a mirror that failed after acceptance without a second call", async () => {
		const { test, task, core, apply } = await setup();
		vi.spyOn(test.store, "setTaskFlowVersion").mockImplementationOnce(() => {
			throw new Error("disk full");
		});
		const call = vi.spyOn(test.fake.core, "call");

		expect(await apply()).toMatchObject({ unfinished: [task.key] });
		await migrateFlow(test.engine, test.project.id);

		expect(call).toHaveBeenCalledTimes(1);
		expect(test.store.taskFlowVersion(task.id)).toBe(core.data.flowVersionId);
		expect(test.store.flowMigrationOf(task.id)).toBeUndefined();
	});

	it("resumes an intent that was only written", async () => {
		const { test, task, core, counter } = await setup();
		const target = addVersion(test, NO_TODO_SPEC);
		test.store.addFlowMigration(task.id, target.id, counter);

		await migrateFlow(test.engine, test.project.id);

		expect(core).toMatchObject({
			effectName: "repin",
			data: { flowVersionId: target.id },
		});
		expect(test.store.flowMigrationOf(task.id)).toBeUndefined();
	});

	it("drops an intent whose task moved on before its pin did", async () => {
		const { test, task, core, coreTaskId, counter } = await setup();
		const target = addVersion(test, NO_TODO_SPEC);
		test.store.addFlowMigration(task.id, target.id, counter);
		test.fake.enter(coreTaskId, "claiming");
		const update = vi.spyOn(test.fake.core, "update");

		expect(await migrateFlow(test.engine, test.project.id)).toMatchObject({
			draining: [task.key],
		});
		expect(update).not.toHaveBeenCalled();
		expect(test.store.flowMigrationOf(task.id)).toBeUndefined();
		expect(core.data.flowVersionId).toBeNull();
	});

	it("never overwrites an unresolved intent; a later migrateFlow finishes both versions", async () => {
		const { test, task, core, apply } = await setup();
		const update = vi
			.spyOn(test.fake.core, "update")
			.mockRejectedValue(new Error("db down"));

		expect(await apply()).toMatchObject({ unfinished: [task.key] });
		const intent = test.store.flowMigrationOf(task.id);
		const call = vi.spyOn(test.fake.core, "call");

		expect(
			await applyFlowVersion(
				test.engine,
				test.project.id,
				LABEL_SPEC,
				ApplyMode.Migrate,
			),
		).toMatchObject({ ok: true, version: 2, unfinished: [task.key] });
		expect(test.store.flowMigrationOf(task.id)).toEqual(intent);
		expect(call).not.toHaveBeenCalled();

		update.mockRestore();
		call.mockRestore();
		const pinsSeen: unknown[] = [];
		const original = test.fake.core.call;
		// Each repin finishes as soon as it is accepted, as a real core's {} effect soon does.
		vi.spyOn(test.fake.core, "call").mockImplementation(async (...args) => {
			pinsSeen.push(core.data.flowVersionId);
			const answer = await original(...args);
			test.fake.hooks.finish(core.id);

			return answer;
		});
		await migrateFlow(test.engine, test.project.id);
		const [v2, v3] = test.store
			.listFlowVersions(test.project.id)
			.map((row) => row.id);

		expect(pinsSeen).toEqual([v2, v3]);
		expect(test.store.taskFlowVersion(task.id)).toBe(v3);
		expect(test.store.flowMigrationOf(task.id)).toBeUndefined();
	});
});

describe("reconcileProject", () => {
	it("goes on to the next intent after one fails", async () => {
		current = createVersionedEngine();
		const test = current;
		const first = await idleTaskIn(test, "backlog", "first");
		const second = await idleTaskIn(test, "backlog", "second");
		const target = addVersion(test, NO_TODO_SPEC);

		for (const { task, coreTaskId } of [first, second]) {
			test.store.addFlowMigration(
				task.id,
				target.id,
				liveCore(test, coreTaskId).counter,
			);
		}

		test.fake.hooks.onBeforeCall((coreTaskId) => {
			if (coreTaskId === first.coreTaskId) {
				throw new Error("core down");
			}
		});
		await reconcileProject(test.engine, test.project.id);

		expect(test.store.flowMigrationOf(first.task.id)).toBeDefined();
		expect(test.store.flowMigrationOf(second.task.id)).toBeUndefined();
		expect(test.warnings).toEqual([expect.stringContaining("core down")]);
	});
});
