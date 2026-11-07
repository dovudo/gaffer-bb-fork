import { describe, expect, it } from "vitest";
import { createTestEngine } from "../../test/fakes/engine.js";
import { EffectName, StageName } from "../flow/index.js";
import { callEffect } from "./call.js";
import { ensureCoreTask } from "./create.js";
import { readState } from "./read.js";
import { requestStage } from "./status.js";

describe("ensureCoreTask", () => {
	it("creates one core task per task, in the task's stage, and links it", async () => {
		const { engine, fake, store, addTask } = createTestEngine();
		const task = addTask("One");

		const first = await ensureCoreTask(engine, task.id);
		const second = await ensureCoreTask(engine, task.id);

		expect(second).toBe(first);
		expect(fake.tasks.size).toBe(1);
		expect(fake.tasks.get(first)).toMatchObject({
			stageName: "backlog",
			data: { taskId: task.id },
		});
		expect(store.getCoreTask(task.id)?.coreTaskId).toBe(first);
	});

	it("creates the core task again when the linked one is gone", async () => {
		const { engine, fake, store, addTask } = createTestEngine();
		const task = addTask("One");
		const first = await ensureCoreTask(engine, task.id);
		fake.tasks.delete(first);

		const second = await ensureCoreTask(engine, task.id);

		expect(second).not.toBe(first);
		expect(store.getCoreTask(task.id)?.coreTaskId).toBe(second);
		expect(fake.tasks.size).toBe(1);
	});

	it("rejects an unknown task", async () => {
		const { engine } = createTestEngine();

		await expect(ensureCoreTask(engine, "nope")).rejects.toThrow(
			"Task not found",
		);
	});
});

describe("callEffect", () => {
	it("calls an allowed effect and announces the change", async () => {
		const { engine, fake, addTask, published } = createTestEngine();
		const task = addTask("One");

		const result = await callEffect(engine, task.id, EffectName.Plan);

		expect(result).toEqual({ ok: true });
		expect([...fake.tasks.values()][0]?.effectName).toBe("plan");
		expect(published).toEqual([{ channel: "gaffer-changed", payload: {} }]);
	});

	it("rejects a stale counter", async () => {
		const { engine, addTask, published } = createTestEngine();
		const task = addTask("One");

		const result = await callEffect(engine, task.id, EffectName.Plan, 99);

		expect(result).toEqual({
			ok: false,
			reason: "Gaffer: plan rejected (stale)",
		});
		expect(published).toEqual([]);
	});

	it("reports a stale counter before the stage check", async () => {
		const { engine, addTask } = createTestEngine();
		const task = addTask("One");

		const result = await callEffect(engine, task.id, EffectName.Approve, 99);

		expect(result).toEqual({
			ok: false,
			reason: "Gaffer: approve rejected (stale)",
		});
	});

	it("makes a repeated click stale and replaces a running effect once", async () => {
		const { engine, fake, addTask } = createTestEngine();
		const task = addTask("One");
		const coreTaskId = await ensureCoreTask(engine, task.id);
		fake.enter(coreTaskId, StageName.Claiming);
		const counter = fake.tasks.get(coreTaskId)?.counter;

		expect(await callEffect(engine, task.id, EffectName.Stop, counter)).toEqual(
			{ ok: true },
		);
		expect(fake.tasks.get(coreTaskId)?.effectName).toBe("stop");
		expect(await callEffect(engine, task.id, EffectName.Stop, counter)).toEqual(
			{ ok: false, reason: "Gaffer: stop rejected (stale)" },
		);
	});

	it("accepts the current counter", async () => {
		const { engine, addTask } = createTestEngine();
		const task = addTask("One");

		expect(await callEffect(engine, task.id, EffectName.Plan, 1)).toEqual({
			ok: true,
		});
	});

	it("rejects an effect the stage does not allow, and unknown names", async () => {
		const { engine, addTask } = createTestEngine();
		const task = addTask("One");

		expect(await callEffect(engine, task.id, EffectName.Approve)).toEqual({
			ok: false,
			reason: "Gaffer: approve is not allowed in backlog",
		});
		expect(await callEffect(engine, task.id, "bogus")).toEqual({
			ok: false,
			reason: "Gaffer: bogus is not allowed here",
		});
	});
});

describe("requestStage", () => {
	it("maps a move to its effect and calls it with the counter", async () => {
		const { engine, fake, addTask } = createTestEngine();
		const task = addTask("One");

		const result = await requestStage(engine, task.id, StageName.Todo);

		expect(result).toEqual({
			ok: true,
			effect: EffectName.Plan,
			label: "Plan",
		});
		expect([...fake.tasks.values()][0]?.effectName).toBe("plan");
	});

	it("refuses a stale move", async () => {
		const { engine, addTask } = createTestEngine();
		const task = addTask("One");

		const result = await requestStage(engine, task.id, StageName.Todo, 99);

		expect(result).toEqual({
			ok: false,
			message: "Gaffer: plan rejected (stale)",
		});
	});

	it("refuses a move the stage does not allow", async () => {
		const { engine, addTask } = createTestEngine();
		const task = addTask("One");

		const result = await requestStage(engine, task.id, StageName.Done);

		expect(result).toEqual({
			ok: false,
			message:
				"Gaffer: backlog → done is not allowed; use Plan or Start or Cancel",
		});
	});
});

describe("readState", () => {
	it("is empty before the task has a core task", async () => {
		const { engine, addTask } = createTestEngine();
		const task = addTask("One");

		expect(await readState(engine, task.id)).toMatchObject({
			taskId: task.id,
			coreTaskId: null,
			stage: null,
			actions: [],
			attempts: 0,
		});
	});

	it("reads the stage, the actions and the task data", async () => {
		const { engine, fake, addTask } = createTestEngine();
		const task = addTask("One");
		const coreTaskId = await ensureCoreTask(engine, task.id);
		fake.enter(coreTaskId, StageName.NeedsHuman);
		const core = fake.tasks.get(coreTaskId);

		if (core) {
			core.data = {
				taskId: task.id,
				reason: "stuck",
				branch: "b",
				attempts: 2,
			};
		}

		const state = await readState(engine, task.id);

		expect(state).toMatchObject({
			coreTaskId,
			stage: "needs_human",
			counter: 2,
			reason: "stuck",
			branch: "b",
			attempts: 2,
			worktreePath: null,
		});
		expect(state.actions.map((action) => action.effect)).toContain(
			EffectName.Retry,
		);
	});
});
