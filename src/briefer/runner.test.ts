import { describe, expect, it } from "vitest";
import { BriefState, QuestionSource } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { fakeThreads } from "../threads/index.js";
import { TPOPS8_FACTS } from "./fixtures-tpops8.js";
import { createBriefer } from "./runner.js";
import type { Seen } from "./trigger.js";
import type { Gathered } from "./types.js";

const MODELS = ["claude-sonnet-5-5", "claude-opus-5-5"];

const flush = async () => {
	for (let turn = 0; turn < 10; turn += 1) {
		await new Promise((resolve) => setImmediate(resolve));
	}
};

const setup = (
	options: { gather?: (taskId: string) => Gathered | { error: string } } = {},
) => {
	const store = openStore();
	const fake = fakeThreads();
	const project = store.createProject({ prefix: "TPOPS", name: "Ops" });
	const tasks = [1, 2, 3].map((n) =>
		store.createTask({ projectId: project.id, title: `task ${n}` }),
	);
	const clock = { now: 1_000_000 };
	const warnings: string[] = [];

	fake.catalogs.set("claude-code", {
		available: true,
		loadError: null,
		models: MODELS,
	});

	const gathered = (taskId: string): Gathered => ({
		facts: { ...TPOPS8_FACTS, key: `KEY-${taskId.slice(0, 4)}` },
		place: {
			bbProjectId: "bb-1",
			directory: "/wt/TPOPS-8",
			machineId: "host-9",
			hidden: true,
		},
	});
	const briefer = createBriefer({
		store,
		threads: fake.threads,
		gather: async (taskId) => (options.gather ?? gathered)(taskId),
		now: () => clock.now,
		warn: (message) => warnings.push(message),
	});
	// Each counter is another stop unless a test says the stage and reason stay.
	const seen = (index: number, extra: Partial<Seen> = {}): Seen => ({
		taskId: tasks[index]?.id ?? "",
		counter: 5,
		attention: true,
		quiet: false,
		busy: false,
		stage: "check",
		reason: `stop ${extra.counter ?? 5}`,
		...extra,
	});
	const pass = async (...items: Seen[]) => {
		for (const item of items) {
			briefer.task(item);
		}

		await briefer.pass();
		await flush();
	};

	return { store, fake, tasks, clock, warnings, seen, pass };
};

describe("the briefer (ADR 0069)", () => {
	it("starts one read-only briefer on Sonnet for a new stop under Needs you", async () => {
		const world = setup();

		await world.pass(world.seen(0));

		expect(world.fake.spawned).toHaveLength(1);
		expect(world.fake.spawned[0]).toMatchObject({
			projectId: "bb-1",
			worktreePath: "/wt/TPOPS-8",
			hostId: "host-9",
			preset: {
				providerId: "claude-code",
				modelId: "claude-sonnet-5-5",
				machineId: "host-9",
			},
			metadata: { gafferRole: "briefer", gafferTask: world.tasks[0]?.id },
		});
		expect(world.fake.spawned[0]?.prompt).toContain("Change nothing");
		expect(world.store.getBrief(world.tasks[0]?.id ?? "")).toMatchObject({
			state: BriefState.Running,
			counter: 5,
			threadId: "thread-1",
			model: "claude-code/claude-sonnet-5-5",
		});
	});

	it("writes one brief per stop and a new one when the stop changes", async () => {
		const world = setup();

		await world.pass(world.seen(0));
		await world.pass(world.seen(0));
		expect(world.fake.spawned).toHaveLength(1);

		await world.pass(world.seen(0, { counter: 9 }));
		expect(world.fake.stopped).toEqual(["thread-1"]);
		expect(world.fake.spawned).toHaveLength(2);
		expect(world.store.getBrief(world.tasks[0]?.id ?? "")?.counter).toBe(9);
	});

	it("briefs no stop Gaffer heals by itself, no busy stage and no stage without a person", async () => {
		const world = setup();

		await world.pass(
			world.seen(0, { quiet: true }),
			world.seen(1, { busy: true }),
			world.seen(2, { attention: false }),
		);

		expect(world.fake.spawned).toEqual([]);
		expect(world.store.listBriefs()).toEqual([]);
	});

	it("runs at most two briefers at a time", async () => {
		const world = setup();

		await world.pass(world.seen(0), world.seen(1), world.seen(2));
		expect(world.fake.spawned).toHaveLength(2);

		world.store.finishBrief("thread-1", "{}", null);
		await world.pass(world.seen(0), world.seen(1), world.seen(2));
		expect(world.fake.spawned).toHaveLength(3);
	});

	it("falls back to Opus when Sonnet is not offered", async () => {
		const world = setup();

		world.fake.catalogs.set("claude-code", {
			available: true,
			loadError: null,
			models: ["claude-opus-5-5"],
		});
		await world.pass(world.seen(0));

		expect(world.fake.spawned[0]?.preset.modelId).toBe("claude-opus-5-5");
	});

	it("gives up after five minutes and stops the thread", async () => {
		const world = setup();
		const taskId = world.tasks[0]?.id ?? "";

		await world.pass(world.seen(0));
		world.clock.now += 5 * 60_000 + 1;
		await world.pass(world.seen(0));

		expect(world.store.getBrief(taskId)).toMatchObject({
			state: BriefState.Failed,
			error: "no brief within 5 minutes",
		});
		expect(world.fake.stopped).toEqual(["thread-1"]);
	});

	it("nudges a briefer that went idle without a brief once, then gives up", async () => {
		const world = setup();
		const taskId = world.tasks[0]?.id ?? "";

		await world.pass(world.seen(0));
		world.fake.infos.set("thread-1", { status: "idle", deleted: false });
		world.clock.now += 61_000;
		await world.pass(world.seen(0));
		expect(world.fake.sent).toEqual([
			{
				threadId: "thread-1",
				text: expect.stringContaining("Call gaffer_brief now"),
			},
		]);

		world.clock.now += 61_000;
		await world.pass(world.seen(0));
		expect(world.store.getBrief(taskId)).toMatchObject({
			state: BriefState.Failed,
			error: "the briefer ended its turn without a brief",
		});
	});

	it("leaves the card as it is when the task cannot be briefed", async () => {
		const world = setup({
			gather: () => ({ error: "the project is not linked to a bb project" }),
		});

		await world.pass(world.seen(0));

		expect(world.store.getBrief(world.tasks[0]?.id ?? "")).toMatchObject({
			state: BriefState.Failed,
			error: "the project is not linked to a bb project",
		});
		expect(world.fake.spawned).toEqual([]);
	});

	it("drops a queued brief the stop no longer wants", async () => {
		const world = setup();
		const taskId = world.tasks[0]?.id ?? "";

		world.store.queueBrief(taskId, 5);
		await world.pass(world.seen(0, { quiet: true }));

		expect(world.store.getBrief(taskId)?.state).toBe(BriefState.Failed);
		expect(world.fake.spawned).toEqual([]);
	});

	it("carries a ready brief over a flow migration that keeps the stop", async () => {
		const world = setup();
		const taskId = world.tasks[0]?.id ?? "";
		const parked = { stage: "needs_human", reason: "verify failed" };

		await world.pass(world.seen(0, parked));
		world.store.finishBrief("thread-1", '{"question":"Что дальше?"}', null);

		// `flow migrate` re-pins the task: a new counter, the same stage, reason and questions.
		await world.pass(world.seen(0, { ...parked, counter: 6 }));

		expect(world.fake.spawned).toHaveLength(1);
		expect(world.store.getBrief(taskId)).toMatchObject({
			state: BriefState.Ready,
			counter: 6,
			body: '{"question":"Что дальше?"}',
		});
	});

	it("writes a new brief when the stage, the reason or the open questions change", async () => {
		const world = setup();
		const taskId = world.tasks[0]?.id ?? "";
		const parked = { stage: "needs_human", reason: "verify failed" };
		const ready = (threadId: string) =>
			world.store.finishBrief(threadId, "{}", null);

		await world.pass(world.seen(0, parked));
		ready("thread-1");
		await world.pass(world.seen(0, { ...parked, counter: 6, reason: "x" }));
		expect(world.fake.spawned).toHaveLength(2);

		ready("thread-2");
		await world.pass(
			world.seen(0, { ...parked, reason: "x", counter: 7, stage: "check" }),
		);
		expect(world.fake.spawned).toHaveLength(3);

		ready("thread-3");
		world.store.addOwnerQuestion({
			taskId,
			question: "Какой сервер?",
			blocking: true,
			source: QuestionSource.Builder,
		});
		await world.pass(
			world.seen(0, { ...parked, reason: "x", counter: 8, stage: "check" }),
		);
		expect(world.fake.spawned).toHaveLength(4);
		expect(world.store.getBrief(taskId)).toMatchObject({
			state: BriefState.Running,
			counter: 8,
		});
	});
});
