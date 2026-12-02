import { afterEach, describe, expect, it, vi } from "vitest";
import { StageName } from "../../src/flow/index.js";
import { runningStage } from "../../src/queue/index.js";
import { rolesOf } from "../../src/spec/index.js";
import { InternalEffect } from "../../src/versions/index.js";
import { createE2e, type E2e, MINUTE, V6 } from "./e2e-world.js";

// ADR 0087: a step that loses the link to the project's machine does not hand the task to the owner. The task
// waits in its stage, one comment opens the outage, the engine runs the stage again once bb sees the machine
// connected (with a backoff), one line closes it; only a long outage goes to needs_human, once.
vi.setConfig({ testTimeout: 60_000 });

let w: E2e;

afterEach(() => w?.cleanup());

const KEY = "ABC-1";
const HOST = "host_example123";
const MACHINE = { hostId: HOST, name: "build-server" };
const HOUR = 60 * MINUTE;

const single = async (options?: Parameters<typeof createE2e>[0]) => {
	w = createE2e({ flow: V6, machine: MACHINE, ...options });
	await w.pass();
	w.task("Add sum");
	await w.act(KEY, "plan");
};

// The link drops as soon as the named effect starts (once).
const dropAt = (effect: string) => {
	w.world.beforeEffect = async (name) => {
		if (name === effect) {
			w.world.linkDown = true;
			w.world.beforeEffect = null;
		}
	};
};

const built = async () => {
	w.agentCommit(KEY);
	await w.agentIdle(KEY, 1000);
};

const opened = () =>
	w.systemOf(KEY).filter((body) => body.includes("пропала связь с сервером"));
const closed = () =>
	w.systemOf(KEY).filter((body) => body.includes("вернулся"));
const runs = (effect: string) =>
	w.world.ran.filter((entry) => entry.startsWith(`${effect}@`)).length;
const lineOf = async () => {
	const rows = (await w.board.board({
		trackerId: w.project.id,
	})) as unknown as {
		key: string;
		machineLine?: string | null;
	}[];

	return rows.find((row) => row.key === KEY)?.machineLine ?? null;
};

describe("a lost link during verify", () => {
	it("waits in verifying, says so once, and goes on by itself when the machine is back after a minute", async () => {
		await single();
		await w.act(KEY, "start");
		dropAt("verify");
		await built();

		expect(w.stageOf(KEY)).toBe(StageName.Verifying);
		expect(w.dataOf(KEY).machineWait).toMatchObject({
			hostId: HOST,
			tries: 1,
			told: true,
		});
		expect(w.dataOf(KEY).attempts ?? 0).toBe(0);
		expect(opened()).toHaveLength(1);
		expect(opened()[0]).toContain("build-server");
		expect(await lineOf()).toBe("ждёт сервер build-server, 1 мин");
		expect(w.pushed).toEqual([]);

		await w.time(MINUTE);
		expect(await lineOf()).toBe("ждёт сервер build-server, 1 мин");
		w.world.linkDown = false;
		await w.time(MINUTE);

		expect(w.stageOf(KEY)).not.toBe(StageName.Verifying);
		expect(w.stageOf(KEY)).not.toBe(StageName.NeedsHuman);
		expect(w.dataOf(KEY).machineWait ?? null).toBeNull();
		expect(w.dataOf(KEY).review).toBeTruthy();
		expect(closed()).toEqual([
			"Gaffer: сервер build-server вернулся через 2 мин, продолжаю",
		]);
		expect(opened()).toHaveLength(1);
		expect(await lineOf()).toBeNull();
		expect(w.pushed).toEqual([]);
	});

	it("calls nothing while bb says the machine is away, for 30 minutes, then goes on with one more comment", async () => {
		await single();
		await w.act(KEY, "start");
		dropAt("verify");
		await built();
		const before = runs("enter") + runs("verify");
		const calls = w.execCalls.length;

		for (let minute = 0; minute < 30; minute += 5) {
			await w.time(5 * MINUTE);
		}

		expect(runs("enter") + runs("verify")).toBe(before);
		expect(w.execCalls.length).toBe(calls);
		expect(await lineOf()).toBe("ждёт сервер build-server, 30 мин");

		w.world.linkDown = false;
		await w.time(MINUTE);

		expect(w.stageOf(KEY)).not.toBe(StageName.Verifying);
		expect(closed()).toEqual([
			"Gaffer: сервер build-server вернулся через 31 мин, продолжаю",
		]);
		expect(opened()).toHaveLength(1);
		expect(w.pushed).toEqual([]);
	});

	it("hands the task to a person once after the limit when the machine stays away (3 hours)", async () => {
		await single();
		await w.act(KEY, "start");
		dropAt("verify");
		await built();

		await w.time(HOUR);
		expect(w.stageOf(KEY)).toBe(StageName.Verifying);
		await w.time(HOUR);

		expect(w.stageOf(KEY)).toBe(StageName.NeedsHuman);
		expect(w.dataOf(KEY).reason).toBe(
			"Сервер build-server недоступен уже 2 ч: Gaffer ждал его и ничего не менял в задаче. Проверьте, что машина включена и подключена к bb, затем запустите шаг снова.",
		);
		expect(w.dataOf(KEY).machineWait ?? null).toBeNull();
		const parked = w
			.systemOf(KEY)
			.filter((body) => body.includes("недоступен уже"));
		expect(parked).toHaveLength(1);
		await w.time(MINUTE);
		expect(w.pushed).toHaveLength(1);

		// The machine comes back an hour later: the stop stays the person's, nothing retries it.
		await w.time(HOUR);
		w.world.linkDown = false;
		await w.time(10 * MINUTE);
		expect(w.stageOf(KEY)).toBe(StageName.NeedsHuman);
		expect(
			w.systemOf(KEY).filter((body) => body.includes("retried it by itself")),
		).toEqual([]);
		expect(w.pushed).toHaveLength(1);
	});

	it("backs off while bb says connected but the link keeps failing, without new comments", async () => {
		await single();
		await w.act(KEY, "start");
		dropAt("verify");
		await built();
		w.world.online = true;

		const tries = () => w.dataOf(KEY).machineWait?.tries ?? 0;

		// At once, then after 1, 2, 4 and 8 minutes.
		await w.time(1_000);
		expect(tries()).toBe(2);
		await w.time(MINUTE);
		expect(tries()).toBe(3);
		await w.time(MINUTE);
		expect(tries()).toBe(3);
		await w.time(MINUTE);
		expect(tries()).toBe(4);
		expect(opened()).toHaveLength(1);
		expect(w.stageOf(KEY)).toBe(StageName.Verifying);
		expect(w.pushed).toEqual([]);
	});

	it("counts a real test failure after the machine is back as an attempt, as before", async () => {
		await single({ settings: { verify: [{ name: "tests", run: "exit 1" }] } });
		await w.act(KEY, "start");
		dropAt("verify");
		await built();
		w.world.linkDown = false;
		await w.time(MINUTE);

		expect(w.dataOf(KEY).attempts).toBe(1);
		expect(w.dataOf(KEY).machineWait ?? null).toBeNull();
		expect(closed()).toHaveLength(1);
		expect(w.stageOf(KEY)).toBe(StageName.Building);
		expect(
			w
				.systemOf(KEY)
				.some((body) => body.startsWith("Gaffer: verify failed (attempt 1/")),
		).toBe(true);
	});

	it("keeps the wait across an engine restart and resumes once", async () => {
		await single();
		await w.act(KEY, "start");
		dropAt("verify");
		await built();
		w.restart();
		w.restart();
		w.world.linkDown = false;
		await w.time(MINUTE);

		expect(w.stageOf(KEY)).not.toBe(StageName.Verifying);
		expect(closed()).toHaveLength(1);
		expect(opened()).toHaveLength(1);
	});

	it("forgets the wait when a person moves the task out of the stage", async () => {
		await single();
		await w.act(KEY, "start");
		dropAt("verify");
		await built();
		await w.act(KEY, "backlog");
		const ran = w.world.ran.length;

		w.world.linkDown = false;
		await w.time(10 * MINUTE);

		expect(w.stageOf(KEY)).toBe("backlog");
		expect(w.world.ran.length).toBe(ran);
		expect(await lineOf()).toBeNull();
	});
});

// The watchdog (branch feat/watchdog, ADR 0086, not imported here) calls a task stuck that stands in a running
// stage with no effect and no move for `stuckAfterHours` (default 4). Hypothesis checked here: a wait for the machine
// looks like that to it while the machine is away (no effect, the counter does not move), so the wait limit (default
// 2 h) must stay below the watchdog's, or the watchdog nudges and parks it first.
describe("what the watchdog would see of a wait", () => {
	it("an offline wait is an idle running stage whose counter does not move until the limit parks it", async () => {
		await single();
		await w.act(KEY, "start");
		dropAt("verify");
		await built();

		const core = w.coreOf(KEY);
		const pinned = w.v.engine.versions.pinned.ofTask(core);
		const spec = pinned.ok ? pinned.spec : null;

		expect(spec && runningStage(spec, core.stageName)).toBe(true);
		expect(spec && rolesOf(spec, core.stageName).builder).toBe(false);
		expect(core.effectName).toBeNull();

		await w.time(HOUR + 59 * MINUTE);
		expect(w.coreOf(KEY).counter).toBe(core.counter);
		await w.time(MINUTE);
		expect(w.stageOf(KEY)).toBe(StageName.NeedsHuman);
	});
});

describe("a lost link during claim", () => {
	it("waits in claiming and claims when the machine is back", async () => {
		await single();
		w.world.linkDown = true;
		await w.act(KEY, "start");

		expect(w.stageOf(KEY)).toBe(StageName.Claiming);
		expect(w.dataOf(KEY).machineWait?.why).toMatch(/Host is not connected/);
		expect(opened()).toHaveLength(1);

		w.world.linkDown = false;
		await w.time(MINUTE);

		expect(w.stageOf(KEY)).toBe(StageName.Building);
		expect(closed()).toHaveLength(1);
		expect(w.pushed).toEqual([]);
	});
});

describe("an older park on a lost link", () => {
	const parkOld = async (reason: string) => {
		const core = w.coreOf(KEY);

		await w.v.fake.core.update(core.id, (data) => ({ ...data, reason }));
		await w.v.engine.core.call(core.id, InternalEffect.Block, {
			expectedCounter: core.counter,
		});
		w.world.linkDown = true;
		await w.settle();
		w.world.linkDown = false;
	};

	it("is taken over as a wait from its park time and sent back to verifying when the machine is connected", async () => {
		await single();
		await w.act(KEY, "start");
		w.agentCommit(KEY);
		w.world.passesOff = true;
		await w.agentIdle(KEY, 1000);
		w.world.passesOff = false;
		await parkOld(
			`verify did not run: tests: machine ${HOST}: Host is not connected`,
		);

		await w.time(MINUTE);

		expect(w.stageOf(KEY)).not.toBe(StageName.NeedsHuman);
		expect(w.stageOf(KEY)).not.toBe(StageName.Verifying);
		expect(w.dataOf(KEY).machineWait ?? null).toBeNull();
		expect(closed()).toHaveLength(1);
		expect(
			w.systemOf(KEY).filter((body) => body.includes("retried it by itself")),
		).toEqual([]);
	});
});

describe("the project's slots", () => {
	it("a task waiting for its machine keeps its slot: the next one stays in the queue", async () => {
		await single({ queue: { maxTotal: 4 }, settings: { maxRunning: 1 } });
		w.task("Second");
		await w.act("ABC-2", "plan");
		await w.act(KEY, "start");
		dropAt("verify");
		await built();
		await w.time(5 * MINUTE);

		expect(w.stageOf(KEY)).toBe(StageName.Verifying);
		expect(w.stageOf("ABC-2")).toBe("todo");
	});
});
