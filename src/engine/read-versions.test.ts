import { afterEach, describe, expect, it } from "vitest";
import { rawData } from "../../test/fakes/raw-data.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { frozenActions } from "../../test/fixtures/kanban-frozen/index.js";
import { NO_TODO_SPEC, V1_SPEC } from "../../test/fixtures/version-specs.js";
import { StageName, Tone } from "../flow/index.js";
import { readState } from "./read.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const versioned = () => {
	current = createVersionedEngine();

	return current;
};

const effectsOf = (state: { actions: { effect: string }[] }) =>
	state.actions.map((action) => action.effect);

describe("readState under versions", () => {
	it("lists only the actions the pinned stage has", async () => {
		const test = versioned();
		const plain = await idleTaskIn(test, "backlog");
		addVersion(test, NO_TODO_SPEC);
		const pinned = await idleTaskIn(test, "backlog");

		expect(effectsOf(await readState(test.engine, plain.task.id))).toEqual([
			"plan",
			"start",
			"cancel",
		]);
		expect(effectsOf(await readState(test.engine, pinned.task.id))).toEqual([
			"start",
			"cancel",
		]);
	});

	it("lists the pinned spec's own actions with their spec labels, kanban as today", async () => {
		const test = versioned();
		const plain = await idleTaskIn(test, "backlog");
		addVersion(test, V1_SPEC);
		const pinned = await idleTaskIn(test, "backlog");

		expect((await readState(test.engine, pinned.task.id)).actions).toEqual([
			...frozenActions(StageName.Backlog),
			{ effect: "triage", label: "Triage", tone: Tone.Secondary },
		]);
		expect((await readState(test.engine, plain.task.id)).actions).toEqual(
			frozenActions(StageName.Backlog),
		);
	});

	it("shows enter as the pinned onEnter, hides repin and displace, keeps lastError raw", async () => {
		const test = versioned();
		addVersion(test, V1_SPEC);
		const { task, coreTaskId } = await idleTaskIn(test, "backlog");
		const core = liveCore(test, coreTaskId);
		const lastError = { message: "boom", effectName: "enter" };
		core.effectName = "enter";
		core.lastError = lastError;

		expect(await readState(test.engine, task.id)).toMatchObject({
			effectName: "welcome",
			lastError,
		});

		core.effectName = "repin";
		expect((await readState(test.engine, task.id)).effectName).toBeNull();
		core.effectName = "displace";
		expect((await readState(test.engine, task.id)).effectName).toBeNull();
	});

	it("gives an unreadable or malformed pin no actions and its reason", async () => {
		const test = versioned();
		const { task, coreTaskId } = await idleTaskIn(test, "backlog");
		liveCore(test, coreTaskId).data = rawData({
			taskId: task.id,
			flowVersionId: -1,
		});

		expect(await readState(test.engine, task.id)).toMatchObject({
			actions: [],
			reason: `task ${task.id} has a malformed flow version pin: -1`,
		});
	});
});
