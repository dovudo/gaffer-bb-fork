import { afterEach, describe, expect, it, vi } from "vitest";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import {
	NO_TODO_SPEC,
	RETARGET_SPEC,
	V1_SPEC,
} from "../../test/fixtures/version-specs.js";
import { StageName } from "../flow/index.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { callEffect } from "./call.js";
import { requestStage } from "./status.js";

const setup = createVersionedEngine;
let current: ReturnType<typeof setup> | undefined;

afterEach(() => current?.reset());

const versioned = () => {
	current = setup();

	return current;
};

describe("callEffect under versions", () => {
	it("allows a spec-only action for its pinned version only", async () => {
		const test = versioned();
		const plain = await idleTaskIn(test, "backlog");
		addVersion(test, V1_SPEC);
		const pinned = await idleTaskIn(test, "backlog");

		expect(await callEffect(test.engine, pinned.task.id, "triage")).toEqual({
			ok: true,
		});
		expect(await callEffect(test.engine, plain.task.id, "triage")).toEqual({
			ok: false,
			reason: "Gaffer: triage is not allowed in backlog",
		});
	});

	it("refuses unregistered and internal names, an unreadable pin and an unknown task", async () => {
		const test = versioned();
		test.store.addFlowVersion(test.project.id, "{");
		const { task } = await idleTaskIn(test, "backlog");

		for (const name of ["nope", "repin", "displace", "enter"]) {
			expect(await callEffect(test.engine, task.id, name)).toEqual({
				ok: false,
				reason: `Gaffer: ${name} is not allowed here`,
			});
		}

		expect(await callEffect(test.engine, task.id, "plan")).toMatchObject({
			ok: false,
			reason: expect.stringContaining(
				`Gaffer: flow version 1 of project ${test.project.id} is invalid`,
			),
		});
		await expect(callEffect(test.engine, "missing", "plan")).rejects.toThrow(
			"Task not found: missing",
		);
	});

	it("fences a counterless call on the snapshot it checked", async () => {
		const test = versioned();
		const { task, coreTaskId } = await idleTaskIn(test, "backlog");
		const call = vi.spyOn(test.fake.core, "call");
		const counter = liveCore(test, coreTaskId).counter;

		expect(await callEffect(test.engine, task.id, "plan")).toEqual({
			ok: true,
		});
		expect(call).toHaveBeenCalledWith(coreTaskId, "plan", {
			expectedCounter: counter,
		});
	});

	it("answers stale when the task moves between the check and the call", async () => {
		const test = versioned();
		addVersion(test, NO_TODO_SPEC);
		const { task, coreTaskId } = await idleTaskIn(test, "building");
		test.fake.hooks.onBeforeCall(() => {
			test.fake.enter(coreTaskId, StageName.Verifying);
		});

		expect(await callEffect(test.engine, task.id, "backlog")).toEqual({
			ok: false,
			reason: "Gaffer: backlog rejected (stale)",
		});
		expect(liveCore(test, coreTaskId).effectName).toBe("verify");
	});

	it("waits for the project key", async () => {
		const test = versioned();
		const { task } = await idleTaskIn(test, "backlog");
		let release = () => {};
		const held = test.engine.versions.serialize(
			test.project.id,
			() =>
				new Promise<void>((resolve) => {
					release = resolve;
				}),
		);
		let done = false;
		const call = callEffect(test.engine, task.id, "plan").then((result) => {
			done = true;

			return result;
		});

		await new Promise((resolve) => setTimeout(resolve, 10));
		expect(done).toBe(false);
		release();
		await held;
		expect(await call).toEqual({ ok: true });
	});
});

describe("requestStage under versions", () => {
	it("refuses a target the pinned spec has no stage for, with no core call", async () => {
		const test = versioned();
		addVersion(test, NO_TODO_SPEC);
		const { task } = await idleTaskIn(test, "backlog");
		const call = vi.spyOn(test.fake.core, "call");

		expect(await requestStage(test.engine, task.id, StageName.Todo)).toEqual({
			ok: false,
			message: "Gaffer: todo is not a stage in flow version 1",
		});
		expect(call).not.toHaveBeenCalled();
	});

	it("refuses a move whose effect the pinned spec changed, with no core call", async () => {
		const test = versioned();
		addVersion(test, RETARGET_SPEC);
		const { task } = await idleTaskIn(test, "backlog");
		const call = vi.spyOn(test.fake.core, "call");

		expect(await requestStage(test.engine, task.id, StageName.Todo)).toEqual({
			ok: false,
			message:
				"Gaffer: backlog → todo is not a board move in flow version 1; use the task's actions",
		});
		expect(call).not.toHaveBeenCalled();
	});

	it("runs plan for the built-in spec and for a stored KANBAN copy", async () => {
		const test = versioned();
		const plain = await idleTaskIn(test, "backlog");
		addVersion(test, KANBAN_SPEC);
		const copy = await idleTaskIn(test, "backlog");

		for (const { task } of [plain, copy]) {
			expect(await requestStage(test.engine, task.id, StageName.Todo)).toEqual({
				ok: true,
				effect: "plan",
				label: "Plan",
			});
		}
	});

	it("answers stale when the task moves after the move was decided", async () => {
		const test = versioned();
		const { task, coreTaskId } = await idleTaskIn(test, "backlog");
		const { pinned } = test.engine.versions;
		const ofTask = pinned.ofTask;
		// requestStage resolves the pin right after reading the task: the task moves on there.
		vi.spyOn(pinned, "ofTask").mockImplementationOnce((core) => {
			test.fake.enter(coreTaskId, StageName.Backlog);

			return ofTask(core);
		});

		expect(await requestStage(test.engine, task.id, StageName.Todo)).toEqual({
			ok: false,
			message: "Gaffer: plan rejected (stale)",
		});
	});
});
