import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StageName } from "../../src/flow/index.js";
import { createE2e, type E2e, MINUTE, V6 } from "./e2e-world.js";

// ADR 0088: heavy steps (the checks, the install) run one at a time on a machine; a second task waits in its stage
// with a visible reason, and a parked task the engine retries by itself waits for a free slot of its project.
vi.setConfig({ testTimeout: 60_000 });

let w: E2e;

afterEach(() => w?.cleanup());

const MACHINE = { hostId: "host_example123", name: "build-server" };
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const lineOf = async (key: string) => {
	const rows = (await w.board.board({
		trackerId: w.project.id,
	})) as unknown as {
		key: string;
		machineLine?: string | null;
	}[];

	return rows.find((row) => row.key === key)?.machineLine ?? null;
};

// Two tasks whose builders end their turns together, so both checks start in one drain, side by side.
const twoBuilt = async (keys: string[]) => {
	for (const key of keys) {
		w.agentCommit(key);
		const { threadId } = w.builder(key);
		const info = w.fake.infos.get(threadId);

		if (info) {
			info.status = "idle";
		}

		await w.lifecycle.idle(threadId);
	}
};

describe("checks on one machine", () => {
	it("run one at a time; the second waits in verifying with the reason on its card", async () => {
		const gate = join(
			process.env.TMPDIR ?? "/tmp",
			`gaffer-gate-${process.pid}-${Date.now()}`,
		);
		const log = `${gate}.log`;
		const run = `n=$(basename "$PWD"); echo "s $n" >> '${log}'; while [ ! -f '${gate}' ]; do sleep 0.02; done; echo "e $n" >> '${log}'`;

		w = createE2e({
			flow: V6,
			machine: MACHINE,
			queue: { maxTotal: 4 },
			settings: { maxRunning: 2, verify: [{ name: "tests", run }] },
		});
		w.world.parallel = true;
		await w.pass();
		w.task("First");
		w.task("Second");
		await w.act("ABC-1", "plan");
		await w.act("ABC-2", "plan");
		expect(w.stageOf("ABC-1")).toBe(StageName.Building);
		expect(w.stageOf("ABC-2")).toBe(StageName.Building);

		await twoBuilt(["ABC-1", "ABC-2"]);
		const settling = w.settle();
		let lines: (string | null)[] = [null, null];

		// Until one task waits and the other's check has started.
		for (
			let round = 0;
			round < 250 && !(lines.some(Boolean) && existsSync(log));
			round += 1
		) {
			await pause(20);
			lines = [await lineOf("ABC-1"), await lineOf("ABC-2")];
		}

		// One check runs, the other task waits for it, named on its card.
		const waiting = lines[0] ? "ABC-1" : "ABC-2";
		const holder = waiting === "ABC-1" ? "ABC-2" : "ABC-1";

		expect(lines.filter(Boolean)).toEqual([
			`ждёт очереди на проверку: идёт ${holder}`,
		]);
		expect(w.stageOf(waiting)).toBe(StageName.Verifying);
		expect(readFileSync(log, "utf8").trim().split("\n")).toHaveLength(1);

		writeFileSync(gate, "");
		await settling;

		const order = readFileSync(log, "utf8")
			.trim()
			.split("\n")
			.map((line) => line.split(" ")[0]);

		expect(order).toEqual(["s", "e", "s", "e"]);
		expect(await lineOf(waiting)).toBeNull();
		expect(w.stageOf("ABC-1")).not.toBe(StageName.Verifying);
		expect(w.stageOf("ABC-2")).not.toBe(StageName.Verifying);
	});
});

describe("a retry of an outage and the project's slots", () => {
	it("waits while the project runs maxRunning tasks and retries once a slot is free", async () => {
		w = createE2e({
			flow: V6,
			machine: MACHINE,
			queue: { maxTotal: 4 },
			settings: { maxRunning: 1 },
		});
		// The AI reviewer's thread ends as error: an outage stop the engine retries by itself.
		w.world.review = () => ({ status: "error", output: "" });
		await w.pass();
		w.task("First");
		await w.act("ABC-1", "plan");
		w.agentCommit("ABC-1");
		await w.agentIdle("ABC-1", 1000);
		expect(w.stageOf("ABC-1")).toBe(StageName.NeedsHuman);

		// Parked, it leaves its slot: the queue starts the next task.
		w.task("Second");
		await w.act("ABC-2", "plan");
		expect(w.stageOf("ABC-2")).toBe(StageName.Building);

		const retried = () =>
			w
				.systemOf("ABC-1")
				.filter((body) => body.includes("retried it by itself")).length;

		await w.time(5 * MINUTE);
		expect(retried()).toBe(0);
		expect(w.stageOf("ABC-1")).toBe(StageName.NeedsHuman);

		// The second task stops (a person's stop): the slot is free, the retry runs.
		await w.act("ABC-2", "backlog");
		await w.time(MINUTE);
		expect(retried()).toBe(1);
	});
});
