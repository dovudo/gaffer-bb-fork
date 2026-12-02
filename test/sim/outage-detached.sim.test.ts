import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StageName } from "../../src/flow/index.js";
import { createE2e, type E2e, MINUTE, V6 } from "./e2e-world.js";

// ADR 0089: a check runs detached on the machine and is polled; a dropped link, a wait for the machine or an engine
// restart reads the same run instead of starting it over (the restart itself: src/detached/run.test.ts), and a new
// stage visit runs it afresh.
vi.setConfig({ testTimeout: 60_000 });

let w: E2e;

afterEach(() => {
	if (w) {
		writeFileSync(gatePath(), "");
		w.cleanup();
	}
});

const KEY = "ABC-1";
const MACHINE = { hostId: "host_example123", name: "build-server" };
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const gatePath = () => join(w.dir, "gate");
const startsPath = () => join(w.dir, "starts");
const starts = () =>
	existsSync(startsPath())
		? readFileSync(startsPath(), "utf8").trim().split("\n").length
		: 0;
const open = () => writeFileSync(gatePath(), "");
const waitFor = async (done: () => boolean) => {
	for (let round = 0; round < 400 && !done(); round += 1) {
		await pause(10);
	}
};

// A check that counts its starts and waits for the gate; `fail` makes it exit 1 once the gate is open.
const single = async (fail = false) => {
	w = createE2e({ flow: V6, machine: MACHINE });
	const run = `echo run >> '${startsPath()}'; while [ ! -f '${gatePath()}' ]; do sleep 0.01; done; echo checked; exit ${fail ? 1 : 0}`;

	w.store.updateSettings(w.project.id, { verify: [{ name: "tests", run }] });
	await w.pass();
	w.task("Add sum");
	await w.act(KEY, "plan");
	await w.act(KEY, "start");
	w.agentCommit(KEY);
};

describe("a detached check", () => {
	it("survives a short drop of the link while it runs: read once, no wait", async () => {
		await single();
		const idle = w.agentIdle(KEY, 1000);

		await waitFor(() => starts() === 1);
		w.world.linkDown = true;
		await pause(200);
		w.world.linkDown = false;
		open();
		await idle;

		expect(starts()).toBe(1);
		expect(w.dataOf(KEY).machineWait ?? null).toBeNull();
		expect(w.stageOf(KEY)).not.toBe(StageName.Verifying);
		expect(w.dataOf(KEY).review?.verify).toEqual([
			{ name: "tests", ok: true, output: "checked\n" },
		]);
	});

	it("a longer drop waits for the machine; the re-run attaches to the run that went on", async () => {
		await single();
		w.world.patienceMs = 100;
		const idle = w.agentIdle(KEY, 1000);

		await waitFor(() => starts() === 1);
		w.world.linkDown = true;
		await idle;

		expect(w.stageOf(KEY)).toBe(StageName.Verifying);
		expect(w.dataOf(KEY).machineWait?.why).toMatch(/Host is not connected/);
		expect(w.dataOf(KEY).attempts ?? 0).toBe(0);

		open();
		w.world.linkDown = false;
		await w.time(MINUTE);

		expect(starts()).toBe(1);
		expect(w.stageOf(KEY)).not.toBe(StageName.Verifying);
		expect(
			w.systemOf(KEY).filter((body) => body.includes("вернулся")),
		).toHaveLength(1);
	});

	it("a new stage visit runs the check afresh: a failed check and the next round", async () => {
		await single(true);
		open();
		await w.agentIdle(KEY, 1000);

		expect(starts()).toBe(1);
		expect(w.dataOf(KEY).attempts).toBe(1);
		expect(w.stageOf(KEY)).toBe(StageName.Building);

		await w.agentIdle(KEY, 2000);
		expect(starts()).toBe(2);
		expect(w.dataOf(KEY).reason).toBe(
			"verify failed after 2 attempts: tests: checked",
		);
	});

	it("runs as one call when the setting is off, as before", async () => {
		await single();
		w.world.detachedOn = false;
		open();
		await w.agentIdle(KEY, 1000);

		const gitDir = execFileSync("git", ["rev-parse", "--absolute-git-dir"], {
			cwd: w.dataOf(KEY).worktreePath ?? "",
			encoding: "utf8",
		}).trim();

		expect(starts()).toBe(1);
		expect(existsSync(join(gitDir, "gaffer-checks"))).toBe(false);
		expect(w.stageOf(KEY)).not.toBe(StageName.Verifying);
	});
});
