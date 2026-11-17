import { RejectReason } from "gaffer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { archiveProject } from "../../src/project-manage/index.js";
import { V5 } from "./e2e-world.js";
import { MIN, type QueueWorld, queueWorld } from "./queue-world.js";

// The queue of To start (ADR 0059) over the whole engine: the real store, projection, effects and board
// handlers with a fake core and fake bb threads. The clock is the world's own; only `w.time` moves it.
vi.setConfig({ testTimeout: 60_000 });

let current: QueueWorld | undefined;

afterEach(() => current?.w.cleanup());

const open = async (options: Parameters<typeof queueWorld>[0] = {}) => {
	current = await queueWorld(options);

	return current;
};

const sayings = (x: QueueWorld, key: string) => x.w.systemOf(key);

describe("1. a task dragged into To start starts by itself", () => {
	it.each([
		["the no-git operations flow", undefined, "working"],
		["the git flow", V5, "building"],
	])("on the next pass: %s", async (_name, flow, running) => {
		const x = await open(flow ? { flow } : {});
		const key = x.task("a");

		await x.dragOnly(key);
		await x.w.drain();

		// -- in the queue, with the pass still to come
		expect((await x.row(key)).queue).toEqual({
			position: 1,
			reason: "starts on the next pass",
		});
		expect(x.builders()).toBe(0);

		await x.w.settle();

		expect(x.w.stageOf(key)).toBe(running);
		expect(x.builders()).toBe(1);
		expect(sayings(x, key)).toContain("Gaffer: started from the queue");
		expect((await x.row(key)).queue).toBeNull();
		expect(x.w.v.warnings).toEqual([]);
	});

	it("shows the same on the task's detail", async () => {
		const x = await open({ settings: { maxRunning: 0 } });
		const key = x.task("a");

		await x.drag(key);

		expect((await x.w.board.task({ key })).queue).toEqual({
			position: 1,
			reason: "auto-start is off (max running 0)",
		});
	});

	it("leaves a task in the backlog alone", async () => {
		const x = await open();
		const key = x.task("a");

		await x.w.settle();

		expect(x.w.stageOf(key)).toBe("backlog");
		expect((await x.row(key)).queue).toBeNull();
		expect(x.builders()).toBe(0);
	});
});

describe("2. the project's WIP limit", () => {
	it("holds the third task until one finishes, then starts it", async () => {
		const x = await open();
		const [a, b, c] = [x.task("a"), x.task("b"), x.task("c")];

		for (const key of [a, b, c]) {
			await x.drag(key);
			await x.w.time(MIN);
		}

		expect(x.stages()).toEqual({ [a]: "working", [b]: "working", [c]: "todo" });
		expect((await x.row(c)).queue).toEqual({
			position: 1,
			reason: "waits for a free slot (2 of 2 running in ABC)",
		});

		await x.w.time(10 * MIN);
		expect(x.w.stageOf(c)).toBe("todo");

		await x.finish(a);

		expect(x.stages()).toEqual({ [a]: "done", [b]: "working", [c]: "working" });
		expect(x.builders()).toBe(3);
	});

	it("frees a slot when a task waits for a person (a stage that is not machine-driven)", async () => {
		const x = await open();
		const [a, b, c] = [x.task("a"), x.task("b"), x.task("c")];

		for (const key of [a, b, c]) {
			await x.drag(key);
		}

		expect(x.w.stageOf(c)).toBe("todo");
		expect((await x.press(a, "toHuman")).ok).toBe(true);

		expect(x.w.stageOf(a)).toBe("needs_human");
		expect(x.w.stageOf(c)).toBe("working");
	});

	it("follows the project's maxRunning, read on every pass", async () => {
		const x = await open({ settings: { maxRunning: 1 } });
		const [a, b] = [x.task("a"), x.task("b")];

		await x.drag(a);
		await x.drag(b);
		expect(x.w.stageOf(b)).toBe("todo");

		x.w.store.updateSettings(x.w.project.id, { maxRunning: 2 });
		await x.w.settle();

		expect(x.w.stageOf(b)).toBe("working");
	});
});

describe("3. the global limit across projects", () => {
	it("holds a task of another project when the total is reached", async () => {
		const x = await open({ maxTotal: 3 });
		const other = x.other("XYZ");
		const [a1, a2] = [x.task("a"), x.task("a")];
		const [b1, b2] = [other.task("b"), other.task("b")];

		for (const key of [a1, a2, b1, b2]) {
			await x.drag(key);
			await x.w.time(MIN);
		}

		expect(x.stages()).toEqual({
			[a1]: "working",
			[a2]: "working",
			[b1]: "building",
			[b2]: "todo",
		});
		expect((await x.row(b2)).queue).toEqual({
			position: 1,
			reason: "waits for a free slot (3 of 3 running in total)",
		});

		await x.finish(a1);
		expect(x.w.stageOf(b2)).toBe("building");
	});
});

describe("4. the order: priority, then who came first", () => {
	it("starts urgent before high before the rest, and the oldest first among equals", async () => {
		const x = await open({ settings: { maxRunning: 1 } });
		const running = x.task("running");

		await x.drag(running);

		// Created in this order, dragged in the other: arrival, not the task number, decides among equals.
		const late = x.task("late");
		const early = x.task("early");
		const high = x.task("high", "high");
		const urgent = x.task("urgent", "urgent");

		for (const key of [early, late, high, urgent]) {
			await x.drag(key);
			await x.w.time(MIN);
		}

		expect((await x.row(urgent)).queue?.position).toBe(1);
		expect((await x.row(high)).queue?.position).toBe(2);
		expect((await x.row(early)).queue?.position).toBe(3);
		expect((await x.row(late)).queue?.position).toBe(4);

		const order: string[] = [];
		let last = running;

		for (let round = 0; round < 4; round += 1) {
			await x.finish(last);
			const started = [urgent, high, early, late].find(
				(key) => x.w.stageOf(key) === "working" && !order.includes(key),
			);

			if (!started) {
				throw new Error("nothing started");
			}

			order.push(started);
			last = started;
		}

		expect(order).toEqual([urgent, high, early, late]);
	});
});

describe("5. blockers keep a task waiting", () => {
	it("waits for the blocker, says which, and starts when it is done", async () => {
		const x = await open();
		const blocker = x.task("blocker");
		const task = x.task("task");

		x.w.store.addEdge(x.w.taskOf(blocker).id, x.w.taskOf(task).id);
		await x.drag(task);

		expect(x.w.stageOf(task)).toBe("todo");
		expect((await x.row(task)).queue).toEqual({
			position: 1,
			reason: `waits for ${blocker}`,
		});
		expect(x.builders()).toBe(0);

		await x.drag(blocker);
		expect(x.w.stageOf(blocker)).toBe("working");
		expect(x.w.stageOf(task)).toBe("todo");

		await x.finish(blocker);
		expect(x.w.stageOf(task)).toBe("working");
	});
});

describe("5b. tasks released by a finished dependency (ADR 0065)", () => {
	it("join the queue and start within the project's limit, the next one when a slot frees", async () => {
		const x = await open();
		const blocker = x.task("blocker");
		const released = [x.task("d1"), x.task("d2"), x.task("d3"), x.task("d4")];

		for (const key of released) {
			x.w.store.addEdge(x.w.taskOf(blocker).id, x.w.taskOf(key).id);
			x.w.store.setAutostart(x.w.taskOf(key).id, true);
		}

		await x.drag(blocker);
		await x.w.settle();
		expect(released.map((key) => x.w.stageOf(key))).toEqual([
			"backlog",
			"backlog",
			"backlog",
			"backlog",
		]);

		await x.finish(blocker);

		const stages = released.map((key) => x.w.stageOf(key));

		expect(stages.filter((stage) => stage === "working")).toHaveLength(2);
		expect(stages.filter((stage) => stage === "todo")).toHaveLength(2);
		expect(sayings(x, released[3] ?? "")).toContain(
			"Gaffer: dependencies are done, the task waits in the queue for a free slot",
		);

		const first = released.find((key) => x.w.stageOf(key) === "working");

		await x.finish(first ?? "");

		expect(
			released.filter((key) => x.w.stageOf(key) === "working"),
		).toHaveLength(2);
		expect(released.filter((key) => x.w.stageOf(key) === "todo")).toHaveLength(
			1,
		);
	});

	it("start at once when the queue is manual (max running 0), as before", async () => {
		const x = await open({ settings: { maxRunning: 0 } });
		const blocker = x.task("blocker");
		const released = [x.task("d1"), x.task("d2"), x.task("d3")];

		for (const key of released) {
			x.w.store.addEdge(x.w.taskOf(blocker).id, x.w.taskOf(key).id);
			x.w.store.setAutostart(x.w.taskOf(key).id, true);
		}

		await x.press(blocker, "start");
		await x.finish(blocker);

		expect(released.map((key) => x.w.stageOf(key))).toEqual([
			"working",
			"working",
			"working",
		]);
	});
});

describe("6. a project that cannot take work", () => {
	it("does not start a task of an archived project, and starts it after unarchive", async () => {
		const x = await open();
		const key = x.task("a");

		await x.dragOnly(key);
		await x.w.drain();
		await archiveProject(
			{ store: x.w.store, engine: () => x.w.v.engine },
			x.w.project,
			true,
		);

		await x.w.settle();
		expect(x.w.stageOf(key)).toBe("todo");
		expect((await x.row(key)).queue?.reason).toBe("project archived");
		expect(x.builders()).toBe(0);
	});

	it("does not start a task of a project with no settings", async () => {
		const x = await open();
		const project = x.w.store.createProject({
			prefix: "NEW",
			name: "New",
			bbProjectId: "bb-new",
		});
		const task = x.w.store.createTask({ projectId: project.id, title: "t" });

		await x.drag(task.key);

		expect(x.w.stageOf(task.key)).toBe("todo");
		expect((await x.row(task.key)).queue?.reason).toBe("project not set up");
		expect(x.builders()).toBe(0);
	});

	it("does not start a task whose bb project is missing, and starts it once bb knows it again", async () => {
		const x = await open({ sources: { "bb-project-1": ["host_a"] } });
		const key = x.task("a");

		delete x.w.world.sources["bb-project-1"];
		x.w.world.now += 2 * MIN;
		await x.drag(key);

		expect(x.w.stageOf(key)).toBe("todo");
		expect((await x.row(key)).queue?.reason).toBe("bb project missing");

		x.w.world.sources["bb-project-1"] = ["host_a"];
		await x.w.time(2 * MIN);

		expect(x.w.stageOf(key)).toBe("working");
	});

	it("still starts when bb cannot be asked (an outage is not a missing project)", async () => {
		const x = await open({ sources: { "bb-project-1": ["host_a"] } });
		const key = x.task("a");

		x.w.world.sourcesDown = "bb is down";
		x.w.world.now += 2 * MIN;
		await x.drag(key);

		expect(x.w.stageOf(key)).toBe("working");
	});
});

describe("7. max running 0 keeps the queue manual; Start is a person's override", () => {
	it("starts nothing by itself, and Start works at once", async () => {
		const x = await open({ settings: { maxRunning: 0 } });
		const key = x.task("a");

		await x.drag(key);
		await x.w.time(10 * MIN);

		expect(x.w.stageOf(key)).toBe("todo");
		expect((await x.row(key)).queue?.reason).toBe(
			"auto-start is off (max running 0)",
		);

		expect((await x.press(key, "start")).ok).toBe(true);
		expect(x.w.stageOf(key)).toBe("working");
	});

	it("a global limit of 0 keeps every project manual", async () => {
		const x = await open({ maxTotal: 0 });
		const key = x.task("a");

		await x.drag(key);

		expect(x.w.stageOf(key)).toBe("todo");
		expect((await x.row(key)).queue?.reason).toBe(
			"auto-start is off (max running 0)",
		);
	});

	it("Start ignores the limit", async () => {
		const x = await open({ settings: { maxRunning: 1 } });
		const [a, b] = [x.task("a"), x.task("b")];

		await x.drag(a);
		await x.drag(b);
		expect(x.w.stageOf(b)).toBe("todo");

		expect((await x.press(b, "start")).ok).toBe(true);
		expect(x.w.stageOf(b)).toBe("working");
	});
});

describe("8. a restart or a repeated pass never starts a task twice", () => {
	it("the plugin stops right after the start was accepted: the restart runs it once", async () => {
		const x = await open();
		const key = x.task("a");

		await x.dragOnly(key);
		await x.w.drain();
		await x.w.pass();

		// -- the core has the start (todo, effect waiting) and nothing ran it yet
		expect(x.w.coreOf(key).effectName).toBe("start");
		expect(x.w.stageOf(key)).toBe("todo");

		for (let round = 0; round < 3; round += 1) {
			x.w.restart();
			await x.w.pass();
		}

		await x.w.settle();

		expect(x.w.stageOf(key)).toBe("working");
		expect(x.builders()).toBe(1);
		expect(
			sayings(x, key).filter((text) => text.includes("started from the queue")),
		).toHaveLength(1);
	});

	it("a start waiting to run holds its slot against a task that arrives later", async () => {
		const x = await open({ settings: { maxRunning: 1 } });
		const [a, b] = [x.task("a"), x.task("b", "urgent")];

		await x.dragOnly(a);
		await x.w.drain();
		await x.w.pass();
		expect(x.w.coreOf(a).effectName).toBe("start");

		// -- b reaches To start while a's start still waits for the core to run it
		await x.dragOnly(b);
		x.w.v.fake.hooks.finish(x.w.coreOf(b).id, "todo");
		await x.w.pass();

		expect(x.w.coreOf(a).effectName).toBe("start");
		expect(x.w.coreOf(b).effectName).toBeNull();
		expect(x.w.stageOf(b)).toBe("todo");

		await x.w.settle();

		expect(x.stages()).toEqual({ [a]: "working", [b]: "todo" });
	});

	it("two passes at once start it once", async () => {
		const x = await open();
		const key = x.task("a");

		await x.dragOnly(key);
		await x.w.drain();
		await Promise.all([x.w.pass(), x.w.pass(), x.w.pass()]);
		await x.w.settle();

		expect(x.builders()).toBe(1);
		expect(x.w.stageOf(key)).toBe("working");
	});

	it("restarts of the plugin while tasks run start nobody else", async () => {
		const x = await open({ settings: { maxRunning: 1 } });
		const [a, b] = [x.task("a"), x.task("b")];

		await x.drag(a);
		await x.drag(b);

		for (let round = 0; round < 3; round += 1) {
			x.w.restart();
			await x.w.time(MIN);
		}

		expect(x.stages()).toEqual({ [a]: "working", [b]: "todo" });
		expect(x.builders()).toBe(1);
	});
});

describe("9. a task a person stopped is held", () => {
	it("is not started again until Start", async () => {
		const x = await open();
		const key = x.task("a");

		await x.drag(key);
		expect(x.w.stageOf(key)).toBe("working");

		await x.press(key, "stop");
		await x.w.settle();
		await x.w.time(10 * MIN);

		expect(x.w.stageOf(key)).toBe("todo");
		expect(x.w.dataOf(key).held).toBe(true);
		expect((await x.row(key)).queue).toEqual({
			position: null,
			reason: "stopped by you: press Start to run it",
		});
		expect(x.builders()).toBe(1);

		expect((await x.press(key, "start")).ok).toBe(true);
		expect(x.w.stageOf(key)).toBe("working");
		expect(x.w.dataOf(key)).not.toHaveProperty("held");
		expect(x.builders()).toBe(2);
	});

	it("a held task does not take the place of the others", async () => {
		const x = await open({ settings: { maxRunning: 1 } });
		const [a, b] = [x.task("a"), x.task("b")];

		await x.drag(a);
		await x.press(a, "stop");
		await x.w.settle();
		await x.drag(b);

		expect(x.stages()).toEqual({ [a]: "todo", [b]: "working" });
		expect((await x.row(a)).queue?.position).toBeNull();
	});

	it("moving it to the backlog and back into To start is a person's word: it starts", async () => {
		const x = await open();
		const key = x.task("a");

		await x.drag(key);
		await x.press(key, "stop");
		await x.w.settle();
		expect(x.w.stageOf(key)).toBe("todo");

		await x.moveTo(key, "backlog");
		await x.w.time(5 * MIN);
		expect(x.w.stageOf(key)).toBe("backlog");

		await x.drag(key);
		expect(x.w.stageOf(key)).toBe("working");
		expect(x.w.dataOf(key)).not.toHaveProperty("held");
	});
});

describe("10. errors are counted, and after three the task is left in the queue", () => {
	const breakStart = (x: QueueWorld) => {
		const call = x.w.v.engine.core.call;
		const calls = { count: 0 };

		x.w.v.engine.core.call = async (taskId, effect, options) => {
			if (effect === "start") {
				calls.count += 1;

				throw new Error("core is down");
			}

			return call(taskId, effect, options);
		};

		return { calls, restore: () => (x.w.v.engine.core.call = call) };
	};

	it("tries three times 30 seconds apart, then comments once and stops", async () => {
		const x = await open();
		const key = x.task("a");
		const broken = breakStart(x);

		await x.drag(key);
		expect(broken.calls.count).toBe(1);

		// -- passes inside the retry delay do nothing more
		await x.w.time(10_000);
		expect(broken.calls.count).toBe(1);

		await x.w.time(30_000);
		expect(broken.calls.count).toBe(2);

		await x.w.time(30_000);
		expect(broken.calls.count).toBe(3);
		expect(
			sayings(x, key).filter((text) => text.includes("could not start")),
		).toHaveLength(1);

		// -- no loop: the task stays in the queue
		await x.w.time(10 * MIN);
		expect(broken.calls.count).toBe(3);
		expect(x.w.stageOf(key)).toBe("todo");
		expect((await x.row(key)).queue?.reason).toContain("core is down");
		expect(
			x.w.v.warnings.filter((text) => text.includes("queue ABC-1")),
		).toHaveLength(3);

		// -- Start by hand works once the cause is gone
		broken.restore();
		expect((await x.press(key, "start")).ok).toBe(true);
		expect(x.w.stageOf(key)).toBe("working");
		expect(x.w.dataOf(key)).not.toHaveProperty("queueError");
	});

	it("a refusal because a person was first is not an error: no warning, no delay", async () => {
		const x = await open();
		const key = x.task("a");
		const call = x.w.v.engine.core.call;
		let refused = 0;

		x.w.v.engine.core.call = async (taskId, effect, options) => {
			if (effect === "start" && refused === 0) {
				refused += 1;

				return { ok: false, reason: RejectReason.Stale };
			}

			return call(taskId, effect, options);
		};

		await x.drag(key);

		expect(refused).toBe(1);
		expect(x.w.v.warnings).toEqual([]);
		expect(x.w.stageOf(key)).toBe("working");
	});

	it("a success resets the count", async () => {
		const x = await open();
		const key = x.task("a");
		const broken = breakStart(x);

		await x.drag(key);
		await x.w.time(31_000);
		expect(broken.calls.count).toBe(2);

		broken.restore();
		await x.w.time(31_000);

		expect(x.w.stageOf(key)).toBe("working");
		expect(
			sayings(x, key).filter((text) => text.includes("could not start")),
		).toHaveLength(0);
	});
});
