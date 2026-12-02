import { describe, expect, it } from "vitest";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { idleTaskIn, liveCore } from "../../test/fakes/versioned-tasks.js";
import { fakeThreads } from "../threads/index.js";
import { nudge } from "./nudge.js";
import { StuckKind } from "./types.js";

const HOUR = 3_600_000;

const setup = async () => {
	const test = createVersionedEngine();
	const fake = fakeThreads();
	const { task, coreTaskId } = await idleTaskIn(test, "building");
	const deps = {
		engine: () => test.engine,
		store: test.store,
		threads: fake.threads,
		ended: async () => {},
		config: async () => ({ afterMs: 4 * HOUR, everyMs: HOUR }),
		now: () => 9 * HOUR,
		warn: () => {},
	};
	const stuck = (counter: number) => ({
		task,
		core: { ...structuredClone(liveCore(test, coreTaskId)), counter },
		sign: {
			kind: StuckKind.Silent,
			threadId: "thr-1",
			status: "idle",
			eventAt: null,
		},
		silentMs: 5 * HOUR,
		afterMs: 4 * HOUR,
	});

	return { test, fake, deps, stuck, coreTaskId };
};

describe("nudge", () => {
	it("sends one message and marks the visit", async () => {
		const { test, fake, deps, stuck, coreTaskId } = await setup();
		const live = liveCore(test, coreTaskId);

		expect(await nudge(deps, test.engine, stuck(live.counter))).toBe(true);
		expect(fake.sent).toHaveLength(1);
		expect(liveCore(test, coreTaskId).data.stuckNudge).toEqual({
			visit: live.enteredAt,
			at: 9 * HOUR,
		});
		expect(liveCore(test, coreTaskId).counter).toBe(live.counter);
	});

	it("leaves a task alone that moved since the watchdog saw it", async () => {
		const { test, fake, deps, stuck, coreTaskId } = await setup();
		const live = liveCore(test, coreTaskId);

		expect(await nudge(deps, test.engine, stuck(live.counter - 1))).toBe(false);
		expect(fake.sent).toEqual([]);
		expect(liveCore(test, coreTaskId).data.stuckNudge ?? null).toBeNull();
		expect(test.store.listComments(live.data.taskId)).toEqual([]);
	});
});
