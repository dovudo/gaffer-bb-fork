import { afterEach, describe, expect, it, vi } from "vitest";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { V1_SPEC } from "../../test/fixtures/version-specs.js";
import { checkedCall } from "./checked-call.js";
import { ActionKind } from "./types-action.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const setup = () => {
	current = createVersionedEngine();

	return current;
};

const passing = () => vi.fn(async () => undefined);

describe("checkedCall", () => {
	it("runs a spec action of the pinned stage and gives its label", async () => {
		const test = setup();
		addVersion(test, V1_SPEC);
		const { task, coreTaskId } = await idleTaskIn(test, "backlog");
		const prepare = passing();
		const counter = liveCore(test, coreTaskId).counter;

		expect(await checkedCall(test.engine, task.id, "triage", prepare)).toEqual({
			ok: true,
			label: "Triage",
		});
		expect(prepare).toHaveBeenCalledWith(ActionKind.Plain, "Triage");
		expect(liveCore(test, coreTaskId)).toMatchObject({
			effectName: "triage",
			counter: counter + 1,
		});
	});

	it("refuses an effect the pinned stage lacks before prepare, with gate step 4's text", async () => {
		const test = setup();
		const { task } = await idleTaskIn(test, "backlog");
		addVersion(test, V1_SPEC);
		const prepare = passing();
		const call = vi.spyOn(test.fake.core, "call");
		const publish = vi.spyOn(test.engine, "publish");

		expect(await checkedCall(test.engine, task.id, "triage", prepare)).toEqual({
			ok: false,
			reason: "Gaffer: triage is not allowed in backlog",
		});
		expect(prepare).not.toHaveBeenCalled();
		expect(call).not.toHaveBeenCalled();
		expect(publish).not.toHaveBeenCalled();
		expect(test.store.listComments(task.id)).toEqual([]);
	});

	it("returns prepare's refusal without a call", async () => {
		const test = setup();
		const { task } = await idleTaskIn(test, "backlog");
		const call = vi.spyOn(test.fake.core, "call");
		const prepare = vi.fn(async () => "Gaffer: no");

		expect(await checkedCall(test.engine, task.id, "plan", prepare)).toEqual({
			ok: false,
			reason: "Gaffer: no",
		});
		expect(prepare).toHaveBeenCalledWith(ActionKind.BuiltIn, "Plan");
		expect(call).not.toHaveBeenCalled();
	});

	it("classifies under the pin a pending migration moves the task to", async () => {
		const test = setup();
		const { task, coreTaskId } = await idleTaskIn(test, "backlog");
		const v1 = addVersion(test, V1_SPEC);
		test.store.addFlowMigration(
			task.id,
			v1.id,
			liveCore(test, coreTaskId).counter,
		);

		expect(
			await checkedCall(test.engine, task.id, "triage", passing()),
		).toEqual({ ok: true, label: "Triage" });
		expect(test.store.flowMigrationOf(task.id)).toBeUndefined();
	});

	it("waits for an unresolved migration without running prepare", async () => {
		const test = setup();
		const { task, coreTaskId } = await idleTaskIn(test, "backlog");
		const v1 = addVersion(test, V1_SPEC);
		test.store.addFlowMigration(
			task.id,
			v1.id,
			liveCore(test, coreTaskId).counter,
		);
		test.fake.hooks.onBeforeCall(() => {
			throw new Error("core down");
		});
		const prepare = passing();

		expect(await checkedCall(test.engine, task.id, "plan", prepare)).toEqual({
			ok: false,
			reason: "Gaffer: plan waits for a flow migration; run migrateFlow",
		});
		expect(prepare).not.toHaveBeenCalled();
	});
});
