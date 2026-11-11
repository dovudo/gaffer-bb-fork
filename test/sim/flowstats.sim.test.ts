import { afterEach, describe, expect, it, vi } from "vitest";
import { MIN, type QueueWorld, queueWorld } from "./queue-world.js";

// Flow metrics and the bottleneck hint (ADR 0061) over the whole engine: the real store, projection and board
// handlers with a fake core, on the world's own clock.
vi.setConfig({ testTimeout: 60_000 });

const HOUR = 60 * MIN;
let current: QueueWorld | undefined;

afterEach(() => current?.w.cleanup());

const open = async (options: Parameters<typeof queueWorld>[0] = {}) => {
	current = await queueWorld(options);
	// The stage visits read the world's clock, as the queue does.
	current.w.v.engine.now = () => current?.w.world.now ?? 0;

	return current;
};

const visitsOf = (x: QueueWorld, key: string) => {
	const taskId = x.w.taskOf(key).id;

	return x.w.store
		.listStageVisits({ since: 0 })
		.filter((visit) => visit.taskId === taskId);
};

const stats = (x: QueueWorld, trackerId = x.w.project.id) =>
	x.w.board.flowStats({ trackerId });

describe("1. stage visits", () => {
	it("records each stage a task stands in, with its lane and times", async () => {
		const x = await open();
		const key = x.task("a");

		await x.w.settle();
		await x.w.time(5 * MIN);
		await x.drag(key);
		await x.w.time(20 * MIN);
		await x.press(key, "toHuman");
		await x.w.time(2 * HOUR);
		await x.finish(key);

		const visits = visitsOf(x, key);

		expect(visits.map((v) => [v.stage, v.lane])).toEqual([
			["backlog", "backlog"],
			["todo", "start"],
			["working", "working"],
			["needs_human", "needsYou"],
			["done", "done"],
		]);
		expect(visits.map((v) => v.leftAt === null)).toEqual([
			false,
			false,
			false,
			false,
			true,
		]);

		const needsYou = visits[3];
		const working = visits[2];

		expect((needsYou?.leftAt ?? 0) - (needsYou?.enteredAt ?? 0)).toBe(2 * HOUR);
		expect((working?.leftAt ?? 0) - (working?.enteredAt ?? 0)).toBe(20 * MIN);
	});

	it("does not duplicate a visit when the engine restarts", async () => {
		const x = await open();
		const key = x.task("a");

		await x.drag(key);
		const before = visitsOf(x, key).length;

		x.w.restart();
		await x.w.settle();

		expect(visitsOf(x, key)).toHaveLength(before);
	});
});

describe("2. the numbers and the bottleneck", () => {
	it("names Needs you when cards wait on the owner", async () => {
		const x = await open({ settings: { maxRunning: 4 } });
		const keys = [x.task("a"), x.task("b"), x.task("c")];

		for (const key of keys) {
			await x.drag(key);
			await x.press(key, "toHuman");
		}

		await x.w.time(9 * HOUR);

		const result = await stats(x);

		expect(result.bottleneck).toMatchObject({
			lane: "needsYou",
			cards: 3,
			reason: "Needs you: 3 cards waiting on average 9 h",
		});
		expect(result.lanes.find((lane) => lane.lane === "needsYou")?.wip).toBe(3);
	});

	it("averages a lane over finished visits", async () => {
		const x = await open();
		const [a, b] = [x.task("a"), x.task("b")];

		for (const [key, wait] of [
			[a, 1 * HOUR],
			[b, 3 * HOUR],
		] as const) {
			await x.drag(key);
			await x.press(key, "toHuman");
			await x.w.time(wait);
			await x.finish(key);
		}

		const lane = (await stats(x)).lanes.find((l) => l.lane === "needsYou");

		expect(lane).toMatchObject({ wip: 0, avgMs: 2 * HOUR, visits: 2 });
		expect((await stats(x)).throughput).toBeCloseTo(2 / 14, 2);
		expect((await stats(x, "all")).projects).toHaveLength(1);
	});

	it("names the WIP limit when To start tasks wait for a free slot", async () => {
		const x = await open({ settings: { maxRunning: 1 } });
		const keys = [x.task("a"), x.task("b"), x.task("c")];

		for (const key of keys) {
			await x.drag(key);
		}

		await x.w.time(3 * HOUR);

		expect((await stats(x)).bottleneck).toMatchObject({
			lane: "start",
			cards: 2,
		});
	});

	it("does not name To start when the queue is manual", async () => {
		const x = await open({ settings: { maxRunning: 0 } });

		for (const key of [x.task("a"), x.task("b"), x.task("c")]) {
			await x.drag(key);
		}

		await x.w.time(3 * HOUR);

		expect((await stats(x)).bottleneck).toBeNull();
	});

	it("names nothing while nothing has waited long", async () => {
		const x = await open();
		const keys = [x.task("a"), x.task("b")];

		for (const key of keys) {
			await x.drag(key);
			await x.press(key, "toHuman");
		}

		await x.w.time(5 * MIN);

		expect((await stats(x)).bottleneck).toBeNull();
	});
});
