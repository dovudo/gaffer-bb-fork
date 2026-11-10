import { type CallAnswer, RejectReason } from "gaffer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InterruptAt, MINUTE } from "./e2e-world.js";
import {
	CLAIM_V8,
	CLEAN_PROGRESS,
	doneReport,
	later,
	type WaitWorld,
	waitReport,
	waitWorld,
	writeProgress,
} from "./wait-world.js";

// The wait stage of the evaluator loop (ADR 0053) over the whole engine: the real store, projection, effects,
// lifecycle and tool, a fake core and fake bb threads, and the flows-proposed/ops.v4 file as the spec. The clock
// is the world's own and only `w.time` moves it.
vi.setConfig({ testTimeout: 60_000 });

let current: WaitWorld | undefined;

afterEach(() => current?.w.cleanup());

const open = async (options: Parameters<typeof waitWorld>[0] = {}) => {
	current = await waitWorld(options);
	await current.click("start");

	return current;
};

const wakes = (x: WaitWorld) =>
	x.w.world.ran.filter((name) => name.startsWith("wakeNow")).length;
const builders = (x: WaitWorld) =>
	x.w.fake.spawned.filter(
		(input) =>
			!input.title.startsWith("Evaluate ") &&
			!input.title.startsWith("AI review"),
	);
const evaluators = (x: WaitWorld) =>
	x.w.fake.spawned.filter((input) => input.title.startsWith("Evaluate "));
const woken = (x: WaitWorld) =>
	x.w.systemOf(x.key).filter((body) => body.includes("the wait is over"))
		.length;

// The agent finishes and the evaluator says: wait `ms` for `waitFor`.
const waitFor = async (x: WaitWorld, ms: number, what?: string) => {
	x.verdicts.push(() => waitReport(x.w, ms, what));
	await x.built();
};

describe("1. a wait, the wake, the evaluation, done", () => {
	it("waits until the time, wakes once with a new round, and the evaluator finishes it", async () => {
		const x = await open({ settings: { humanCheck: "gated" } });
		const { w, key } = x;

		expect(w.stageOf(key)).toBe("working");
		await waitFor(x, 3 * MINUTE);

		// -- the evaluator's wait: the stage, the data, the comment
		const until = later(w, 3 * MINUTE);

		expect(w.stageOf(key)).toBe("waiting");
		expect(w.dataOf(key)).toMatchObject({
			waitUntil: until,
			waitFor: "ready.txt holds ok",
			waitCount: 1,
		});
		expect(w.coreOf(key).effectName).toBeNull();
		expect(builders(x)).toHaveLength(1);

		// -- the time has not come: nothing is woken
		await w.time(3 * MINUTE - 1000);
		expect(w.stageOf(key)).toBe("waiting");
		expect(wakes(x)).toBe(0);
		await w.time(500);
		expect(wakes(x)).toBe(0);

		// -- the time comes: one pass wakes it, a new builder starts on a fresh thread with the instruction
		await w.time(500);
		expect(wakes(x)).toBe(1);
		expect(w.stageOf(key)).toBe("working");
		expect(builders(x)).toHaveLength(2);
		expect(w.dataOf(key).threadId).toBe("thread-3");
		expect(w.fake.stopped).toContain("thread-1");

		const seed = builders(x)[1]?.prompt ?? "";

		expect(seed).toContain("Definition of done");
		expect(seed).toContain(
			"The wait is over: check ready.txt holds ok, update PROGRESS.md.",
		);
		expect(w.dataOf(key)).not.toHaveProperty("waitUntil");
		expect(w.dataOf(key)).not.toHaveProperty("waitFor");
		expect(woken(x)).toBe(1);

		// -- the round goes through the evaluator as any other and ends the task
		writeProgress(w, key, CLEAN_PROGRESS);
		x.verdicts.push(doneReport());
		await x.built();
		expect(w.stageOf(key)).toBe("done");
		expect(evaluators(x)).toHaveLength(2);
		expect(w.dataOf(key)).not.toHaveProperty("waitCount");

		// -- nothing is woken again, nothing is asked of a person
		await w.time(60 * MINUTE);
		expect(wakes(x)).toBe(1);
		expect(w.stageOf(key)).toBe("done");
		expect(w.pushed).toEqual([]);
		expect(w.v.warnings).toEqual([]);
	});

	it("a wait is not an attention stage: no push, no Needs you, a row with the wait to show", async () => {
		const x = await open({ settings: {} });
		const { w, key } = x;

		await waitFor(x, 30 * MINUTE, "the report is sent");
		await w.time(MINUTE);

		const rows = await w.board.board({ trackerId: w.project.id });
		const row = rows.find((item) => item.key === key);

		expect(row?.stage).toBe("waiting");
		expect(row?.attention).toBe(false);
		expect(row?.waiting).toEqual({
			until: later(w, 29 * MINUTE),
			waitFor: "the report is sent",
			count: 1,
		});
		expect(await w.board.attention()).toMatchObject({ review: 0 });
		expect(w.pushed).toEqual([]);

		const detail = await w.board.task({ key });

		expect(detail.waiting).toEqual(row?.waiting);
	});
});

describe("2. a restart", () => {
	it("during the wait changes nothing: the wake still comes at its time, once", async () => {
		const x = await open();
		const { w, key } = x;

		await waitFor(x, 10 * MINUTE);
		await w.time(4 * MINUTE);
		w.restart();
		await w.settle();
		expect(w.stageOf(key)).toBe("waiting");
		expect(wakes(x)).toBe(0);

		await w.time(5 * MINUTE);
		expect(w.stageOf(key)).toBe("waiting");
		w.restart();
		await w.time(MINUTE);

		expect(w.stageOf(key)).toBe("working");
		expect(wakes(x)).toBe(1);
		expect(builders(x)).toHaveLength(2);
	});

	it("while the engine was down past the time: the first pass after it wakes the task", async () => {
		const x = await open();
		const { w, key } = x;

		await waitFor(x, 10 * MINUTE);
		w.world.down = true;
		w.world.now += 3 * 60 * MINUTE;
		w.restart();
		await w.settle();

		expect(w.stageOf(key)).toBe("working");
		expect(wakes(x)).toBe(1);
		expect(woken(x)).toBe(1);
	});

	it("right after the wake it does not wake again", async () => {
		const x = await open();
		const { w, key } = x;

		await waitFor(x, MINUTE);
		await w.time(MINUTE);
		expect(w.stageOf(key)).toBe("working");

		for (let times = 0; times < 3; times += 1) {
			w.restart();
			await w.time(MINUTE);
		}

		expect(wakes(x)).toBe(1);
		expect(builders(x)).toHaveLength(2);
	});

	it("a crash inside the wake effect: the replay finishes it, one comment, one new builder", async () => {
		const x = await open();
		const { w, key } = x;

		await waitFor(x, MINUTE);
		w.world.crash = {
			effect: "wakeNow",
			checkpoint: {
				name: "note: the wait is over (ready.txt holds ok): the agent checks again in a new round",
				at: InterruptAt.Before,
			},
		};
		await w.time(MINUTE);

		expect(w.world.crashes).toBe(1);
		expect(w.world.down).toBe(true);

		w.restart();
		await w.settle();
		await w.time(MINUTE);

		expect(w.stageOf(key)).toBe("working");
		expect(woken(x)).toBe(1);
		expect(builders(x)).toHaveLength(2);
		expect(w.dataOf(key)).not.toHaveProperty("waitUntil");
	});
});

describe("3. wakeNow, by a person", () => {
	it("starts the new round at once and the original time wakes nothing more", async () => {
		const x = await open();
		const { w, key } = x;

		await waitFor(x, 10 * MINUTE);
		await w.time(2 * MINUTE);
		expect((await x.click("wakeNow")).ok).toBe(true);

		expect(w.stageOf(key)).toBe("working");
		expect(builders(x)).toHaveLength(2);
		expect(builders(x)[1]?.prompt).toContain(
			"The wait is over: check ready.txt holds ok, update PROGRESS.md.",
		);
		expect(w.dataOf(key)).not.toHaveProperty("waitUntil");

		await w.time(60 * MINUTE);
		expect(wakes(x)).toBe(1);
		expect(builders(x)).toHaveLength(2);
		expect(w.stageOf(key)).toBe("working");
	});

	it("is refused when the task has already been woken (a second click)", async () => {
		const x = await open();

		await waitFor(x, MINUTE);
		await x.w.time(MINUTE);

		expect((await x.click("wakeNow")).ok).toBe(false);
		expect(builders(x)).toHaveLength(2);
	});
});

describe("4. the limits of one wait", () => {
	it("a time beyond the project's maxWaitHours is cut to it, with a comment, and the wake comes then", async () => {
		const x = await open({ settings: { maxWaitHours: 2 } });
		const { w, key } = x;
		const start = w.world.now;

		await waitFor(x, 5 * 60 * MINUTE);

		const until = new Date(start + 2 * 60 * MINUTE).toISOString();

		expect(w.dataOf(key).waitUntil).toBe(until);
		expect(
			w
				.systemOf(key)
				.some((body) => body.includes("is beyond the limit of 2 hours")),
		).toBe(true);
		expect(
			w.systemOf(key).some((body) => body.includes(`waiting until ${until}`)),
		).toBe(true);

		await w.time(2 * 60 * MINUTE - 1000);
		expect(w.stageOf(key)).toBe("waiting");
		await w.time(1000);
		expect(w.stageOf(key)).toBe("working");
	});

	it("by default a wait of 23 hours is kept as it is", async () => {
		const x = await open();
		const start = x.w.world.now;

		await waitFor(x, 23 * 60 * MINUTE);
		expect(x.w.dataOf(x.key).waitUntil).toBe(
			new Date(start + 23 * 60 * MINUTE).toISOString(),
		);
		expect(x.w.systemOf(x.key).join("\n")).not.toContain("limit of");
	});

	it("a time that is already past when it is recorded becomes now plus one minute, with a comment", async () => {
		const x = await open();
		const { w: world, key } = x;

		// The evaluator's turn took five minutes: its one-minute wait is over before the effect records it.
		x.afterVerdict.run = () => {
			world.world.now += 5 * MINUTE;
		};
		await waitFor(x, MINUTE);

		const recorded = world.world.now;

		expect(world.dataOf(key).waitUntil).toBe(
			new Date(recorded + MINUTE).toISOString(),
		);
		expect(
			world.systemOf(key).some((body) => body.includes("is not in the future")),
		).toBe(true);
		expect(world.stageOf(key)).toBe("waiting");

		x.afterVerdict.run = null;
		await world.time(MINUTE);
		expect(world.stageOf(key)).toBe("working");
	});

	it("the sixth wait goes to a person; five are allowed", async () => {
		const x = await open();
		const { w: world, key } = x;

		for (let count = 1; count <= 5; count += 1) {
			await waitFor(x, MINUTE);
			expect(world.stageOf(key)).toBe("waiting");
			expect(world.dataOf(key).waitCount).toBe(count);
			await world.time(MINUTE);
			expect(world.stageOf(key)).toBe("working");
		}

		expect(wakes(x)).toBe(5);

		await waitFor(x, MINUTE, "the file again");
		expect(world.stageOf(key)).toBe("needs_human");
		expect(world.dataOf(key).reason).toContain("Waited 5 times already");
		expect(world.dataOf(key).reason).toContain("the file again");
		expect(world.dataOf(key)).not.toHaveProperty("waitUntil");

		await world.time(60 * MINUTE);
		expect(wakes(x)).toBe(5);
		expect(world.stageOf(key)).toBe("needs_human");
		expect(
			await world.board.board({ trackerId: world.project.id }),
		).toMatchObject([{ attention: true }]);
	});

	it("the count starts over after done", async () => {
		const x = await open({ settings: { humanCheck: "gated" } });
		const { w: world, key } = x;

		await waitFor(x, MINUTE);
		await world.time(MINUTE);
		writeProgress(world, key, CLEAN_PROGRESS);
		x.verdicts.push(doneReport());
		await x.built();
		expect(world.stageOf(key)).toBe("done");
		expect(world.dataOf(key)).not.toHaveProperty("waitCount");
	});

	it("the count starts over when a person puts the task back in the backlog", async () => {
		const x = await open();
		const { w: world, key } = x;

		await waitFor(x, 10 * MINUTE);
		expect(world.dataOf(key).waitCount).toBe(1);
		await x.click("backlog");

		expect(world.stageOf(key)).toBe("backlog");
		expect(world.dataOf(key)).not.toHaveProperty("waitCount");
		expect(world.dataOf(key)).not.toHaveProperty("waitUntil");

		await x.click("start");
		await waitFor(x, MINUTE);
		expect(world.dataOf(key).waitCount).toBe(1);
	});
});

describe("5. a person moves the task during the wait", () => {
	const states = [
		["cancel", "canceled"],
		["backlog", "backlog"],
		["toHuman", "needs_human"],
	] as const;

	it.each(states)(
		"%s: the wake at its time does nothing",
		async (effect, stage) => {
			const x = await open();
			const { w: world, key } = x;

			await waitFor(x, 5 * MINUTE);
			await world.time(MINUTE);
			expect((await x.click(effect)).ok).toBe(true);
			expect(world.stageOf(key)).toBe(stage);

			const spawned = world.fake.spawned.length;

			await world.time(60 * MINUTE);

			expect(world.stageOf(key)).toBe(stage);
			expect(wakes(x)).toBe(0);
			expect(world.fake.spawned).toHaveLength(spawned);
			expect(world.v.warnings).toEqual([]);
			expect(woken(x)).toBe(0);
		},
	);

	it("a task a person cancels after the pass read it as due is left canceled", async () => {
		const x = await open();
		const { w: world, key } = x;

		await waitFor(x, 5 * MINUTE);

		const read = world.v.engine.core.listTasks;
		let clicked = false;

		// The pass has read the task (waiting, its time over); then the person's click lands, before the waker calls.
		world.v.engine.core.listTasks = async () => {
			const listed = await read();

			if (!clicked) {
				clicked = true;
				await world.board.runAction({ key, version: 1, effect: "cancel" });
			}

			return listed;
		};
		world.world.now += 5 * MINUTE;
		await world.pass();
		await world.settle();

		expect(clicked).toBe(true);
		expect(world.stageOf(key)).toBe("canceled");
		expect(wakes(x)).toBe(0);
		expect(world.v.warnings).toEqual([]);
	});
});

describe("6. two passes", () => {
	it("one after the other do not wake twice", async () => {
		const x = await open();
		const { w, key } = x;

		await waitFor(x, MINUTE);
		w.world.now += MINUTE;
		await w.pass();
		await w.pass();
		await w.pass();
		await w.settle();

		expect(wakes(x)).toBe(1);
		expect(woken(x)).toBe(1);
		expect(builders(x)).toHaveLength(2);
		expect(w.stageOf(key)).toBe("working");
	});

	it("at the same moment do not wake twice either", async () => {
		const x = await open();
		const { w, key } = x;

		await waitFor(x, MINUTE);
		w.world.now += MINUTE;
		await Promise.all([w.pass(), w.pass(), w.pass()]);
		await w.settle();

		expect(wakes(x)).toBe(1);
		expect(woken(x)).toBe(1);
		expect(builders(x)).toHaveLength(2);
		expect(w.stageOf(key)).toBe("working");
		expect(w.v.warnings).toEqual([]);
	});
});

describe("7. a newer verdict replaces the time", () => {
	it("a wait that came after a hand wake holds until its own time, not the first one's", async () => {
		const x = await open();
		const { w, key } = x;

		await waitFor(x, 5 * MINUTE);
		await x.click("wakeNow");
		await waitFor(x, 20 * MINUTE, "the second check");

		expect(w.dataOf(key)).toMatchObject({
			waitFor: "the second check",
			waitCount: 2,
		});

		// The first time (5 minutes) has long passed; the second (20) has not.
		await w.time(10 * MINUTE);
		expect(w.stageOf(key)).toBe("waiting");
		expect(wakes(x)).toBe(1);

		await w.time(10 * MINUTE);
		expect(w.stageOf(key)).toBe("working");
		expect(wakes(x)).toBe(2);
		expect(builders(x)[2]?.prompt).toContain("check the second check");
	});

	it("a time replaced in the task's data between the pass's read and the wake is honoured", async () => {
		const x = await open();
		const { w, key } = x;

		await waitFor(x, MINUTE);

		const read = w.v.engine.core.listTasks;
		let replaced = false;

		// The pass has read the task as due; before it calls, a newer verdict moved the time an hour on.
		w.v.engine.core.listTasks = async () => {
			const listed = await read();

			if (!replaced) {
				replaced = true;

				const core = listed.find((task) => task.data.taskId !== undefined);

				if (core) {
					await w.v.engine.core.update(core.id, (latest) => ({
						...latest,
						waitUntil: later(w, 60 * MINUTE),
					}));
				}
			}

			return listed;
		};
		w.world.now += MINUTE;
		await w.pass();
		await w.settle();

		expect(replaced).toBe(true);
		expect(w.stageOf(key)).toBe("waiting");
		expect(wakes(x)).toBe(0);

		await w.time(59 * MINUTE);
		expect(w.stageOf(key)).toBe("waiting");
		await w.time(MINUTE);
		expect(w.stageOf(key)).toBe("working");
		expect(wakes(x)).toBe(1);
	});

	it("a task in the stage with no time at all is woken rather than left for ever", async () => {
		const x = await open();
		const { w, key } = x;

		await waitFor(x, 30 * MINUTE);
		await w.v.engine.core.update(w.coreOf(key).id, (latest) => ({
			...latest,
			waitUntil: null,
		}));
		await w.settle();

		expect(w.stageOf(key)).toBe("working");
		expect(wakes(x)).toBe(1);
	});
});

describe("8. the waker's errors", () => {
	// The core refuses the wake call `fails` times (as if it were down), then answers as usual.
	const failing = (x: WaitWorld, fails: number) => {
		const { core } = x.w.v.engine;
		const call = core.call;
		let calls = 0;

		core.call = async (taskId, effect, options) => {
			if (effect === "wakeNow") {
				calls += 1;

				if (calls <= fails) {
					throw new Error("core is down");
				}
			}

			return call(taskId, effect, options);
		};

		return () => calls;
	};
	const errors = (x: WaitWorld) =>
		x.w.v.warnings.filter((line) => line.includes("wake ABC-1"));

	it("are counted, tried again after a pause, and a success clears them", async () => {
		const x = await open();
		const { w, key } = x;
		const calls = failing(x, 2);

		await waitFor(x, MINUTE);
		await w.time(MINUTE);
		expect(calls()).toBe(1);
		expect(errors(x)).toHaveLength(1);
		expect(errors(x)[0]).toContain("core is down (1 of 5 in a row)");
		expect(w.stageOf(key)).toBe("waiting");

		// No new try during the pause, however many passes run.
		await w.time(10_000);
		await w.pass();
		expect(calls()).toBe(1);

		await w.time(20_000);
		expect(calls()).toBe(2);
		expect(errors(x)[1]).toContain("(2 of 5 in a row)");

		await w.time(30_000);
		expect(calls()).toBe(3);
		expect(w.stageOf(key)).toBe("working");
		expect(wakes(x)).toBe(1);
		expect(errors(x)).toHaveLength(2);
	});

	it("five in a row park the task for a person, once, with the reason", async () => {
		const x = await open();
		const { w, key } = x;
		const calls = failing(x, 100);

		await waitFor(x, MINUTE);

		for (let times = 0; times < 5; times += 1) {
			await w.time(31_000 + (times === 0 ? MINUTE : 0));
		}

		expect(calls()).toBe(5);
		expect(errors(x)).toHaveLength(5);
		expect(errors(x)[4]).toContain("(5 of 5 in a row)");
		expect(w.stageOf(key)).toBe("needs_human");
		expect(w.dataOf(key).reason).toBe("cannot wake the task: core is down");
		expect(
			w.systemOf(key).filter((body) => body.includes("cannot wake the task")),
		).toHaveLength(1);
		expect(await w.board.board({ trackerId: w.project.id })).toMatchObject([
			{ attention: true },
		]);

		await w.time(10 * 60 * MINUTE);
		expect(calls()).toBe(5);
	});

	it("four failures, a success, and four more do not park it: the count is of a row", async () => {
		const x = await open();
		const { w, key } = x;
		const { core } = w.v.engine;
		const call = core.call;
		let failNext = 4;

		core.call = async (taskId, effect, options) => {
			if (effect === "wakeNow" && failNext > 0) {
				failNext -= 1;

				throw new Error("core is down");
			}

			return call(taskId, effect, options);
		};

		await waitFor(x, MINUTE);
		await w.time(MINUTE);

		for (let times = 0; times < 4; times += 1) {
			await w.time(31_000);
		}

		expect(failNext).toBe(0);
		expect(w.stageOf(key)).toBe("working");
		expect(errors(x)).toHaveLength(4);

		// A second wait, with four failures again: still not parked.
		failNext = 4;
		await waitFor(x, MINUTE);
		await w.time(MINUTE);

		for (let times = 0; times < 4; times += 1) {
			await w.time(31_000);
		}

		expect(w.stageOf(key)).toBe("working");
		expect(errors(x)).toHaveLength(8);
	});

	it("a refusal of the call is an error, except one that only means someone was first", async () => {
		const x = await open();
		const { w, key } = x;
		const { core } = w.v.engine;
		const call = core.call;
		let reason: string = RejectReason.Stale;

		core.call = async (taskId, effect, options) =>
			effect === "wakeNow"
				? ({ ok: false, reason } as unknown as CallAnswer)
				: call(taskId, effect, options);

		await waitFor(x, MINUTE);
		await w.time(MINUTE);
		reason = RejectReason.NotAllowed;
		await w.time(31_000);
		expect(errors(x)).toEqual([]);
		expect(w.stageOf(key)).toBe("waiting");

		reason = "the core says no";
		await w.time(31_000);
		expect(errors(x)).toHaveLength(1);
		expect(errors(x)[0]).toContain("wakeNow rejected (the core says no)");
		expect(errors(x)[0]).toContain("(1 of 5 in a row)");
	});

	it("a task someone else moved is not an error", async () => {
		const x = await open();
		const { w, key } = x;

		await waitFor(x, MINUTE);
		await x.click("cancel");
		await w.time(10 * MINUTE);

		expect(w.stageOf(key)).toBe("canceled");
		expect(errors(x)).toEqual([]);
	});
});

describe("9. the code flow (claude-sol.v8) wakes the same way", () => {
	it("verify and the AI review, the wait, the wake into building, a new builder, and the way on", async () => {
		current = await waitWorld({ flow: CLAIM_V8 });

		const x = current;
		const { w, key } = x;

		await w.act(key, "plan");
		await w.act(key, "start");
		expect(w.stageOf(key)).toBe("building");

		w.agentCommit(key);
		x.verdicts.push(() =>
			waitReport(w, 3 * MINUTE, "the nightly run is green"),
		);
		await w.agentIdle(key, 1000);
		expect(w.stageOf(key)).toBe("waiting");
		expect(w.dataOf(key).waitCount).toBe(1);

		await w.time(3 * MINUTE);
		expect(w.stageOf(key)).toBe("building");
		expect(builders(x)).toHaveLength(2);
		expect(builders(x)[1]?.prompt).toContain(
			"The wait is over: check the nightly run is green, update PROGRESS.md.",
		);

		w.agentCommit(key);
		x.verdicts.push(doneReport());
		await w.agentIdle(key, 1000);

		// The old route of the flow after a done verdict: not waiting, not building, no second wake.
		expect(["waiting", "building"]).not.toContain(w.stageOf(key));
		expect(evaluators(x)).toHaveLength(2);
		expect(wakes(x)).toBe(1);
		expect(w.dataOf(key)).not.toHaveProperty("waitCount");
	});
});
