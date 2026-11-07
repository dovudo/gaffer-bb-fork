import { afterEach, describe, expect, it, vi } from "vitest";
import {
	applyFlowVersion,
	callEffect,
	migrateFlow,
} from "../../src/engine/index.js";
import { ApplyMode } from "../../src/versions/index.js";
import { createVersionedEngine } from "../fakes/versioned-engine.js";
import { addVersion, idleTaskIn, liveCore } from "../fakes/versioned-tasks.js";
import { LABEL_SPEC, NO_TODO_SPEC } from "../fixtures/version-specs.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

// A task idle in `stage` with a pending intent to NO_TODO that only got written.
const pending = async (stage: string) => {
	current = createVersionedEngine();
	const test = current;
	const { task, coreTaskId } = await idleTaskIn(test, stage);
	const core = liveCore(test, coreTaskId);
	const target = addVersion(test, NO_TODO_SPEC);
	test.store.addFlowMigration(task.id, target.id, core.counter);

	return { test, task, core, target, counter: core.counter };
};

describe("reconciliation inside held keys", () => {
	it("the gate, an apply and migrateFlow resolve a pending intent without waiting on their own key", async () => {
		const gate = await pending("backlog");
		await expect(
			callEffect(gate.test.engine, gate.task.id, "cancel"),
		).resolves.toEqual({ ok: true });
		gate.test.reset();

		const apply = await pending("backlog");
		await expect(
			applyFlowVersion(
				apply.test.engine,
				apply.test.project.id,
				LABEL_SPEC,
				ApplyMode.Migrate,
			),
		).resolves.toMatchObject({ ok: true });
		apply.test.reset();

		const migrate = await pending("backlog");
		await expect(
			migrateFlow(migrate.test.engine, migrate.test.project.id),
		).resolves.toMatchObject({ ok: true });
	}, 2_000);
});

describe("the gate after reconciliation", () => {
	it("checks and fences a counterless call on the repinned task", async () => {
		const { test, task, core, target, counter } = await pending("backlog");
		const call = vi.spyOn(test.fake.core, "call");
		test.fake.hooks.onBeforeCall((_taskId, effectName) => {
			if (effectName === "start") {
				test.fake.hooks.finish(core.id);
			}
		});

		expect(await callEffect(test.engine, task.id, "start")).toEqual({
			ok: true,
		});
		expect(
			call.mock.calls.map(([, name, options]) => [
				name,
				options?.expectedCounter,
			]),
		).toEqual([
			["repin", counter],
			["start", counter + 1],
		]);
		expect(core.data.flowVersionId).toBe(target.id);
	});

	it("answers by the removed stage while displace runs", async () => {
		const { test, task } = await pending("todo");

		expect(await callEffect(test.engine, task.id, "start")).toEqual({
			ok: false,
			reason: "Gaffer: start is not allowed in todo",
		});
	});

	it("answers by needs_human once displace finished", async () => {
		const { test, task, core } = await pending("todo");
		const original = test.fake.core.call;
		vi.spyOn(test.fake.core, "call").mockImplementation(async (...args) => {
			const answer = await original(...args);

			if (args[1] === "displace") {
				test.fake.hooks.finish(core.id, "needs_human");
			}

			return answer;
		});

		expect(await callEffect(test.engine, task.id, "start")).toEqual({
			ok: false,
			reason: "Gaffer: start is not allowed in needs_human",
		});
		expect(await callEffect(test.engine, task.id, "retry")).toEqual({
			ok: true,
		});
	});

	it("rejects a counter taken before the migration as stale", async () => {
		const { test, task, counter } = await pending("backlog");

		expect(await callEffect(test.engine, task.id, "start", counter)).toEqual({
			ok: false,
			reason: "Gaffer: start rejected (stale)",
		});
	});
});
