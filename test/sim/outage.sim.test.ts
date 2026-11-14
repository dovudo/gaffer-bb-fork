import { afterEach, describe, expect, it, vi } from "vitest";
import {
	MAX_OUTAGE_RETRIES,
	OUTAGE_DELAY_MS,
} from "../../src/engine/outage.js";
import { MINUTE } from "./e2e-world.js";
import { doneReport, type WaitWorld, waitWorld } from "./wait-world.js";

// An outage stop (here: no evaluator gave a verdict) is retried by the engine by itself after a pause, a few
// times, over the whole engine with the ops.v4 flow; only then the task waits for a person.
vi.setConfig({ testTimeout: 60_000 });

let current: WaitWorld | undefined;

afterEach(() => current?.w.cleanup());

const open = async () => {
	current = await waitWorld({ settings: { humanCheck: "gated" } });
	await current.click("start");

	return current;
};

const retries = (x: WaitWorld) =>
	x.w.systemOf(x.key).filter((body) => body.includes("retried it by itself"))
		.length;

describe("outage retry", () => {
	it("repeats an evaluation that could not run after a pause, and the task goes on", async () => {
		const x = await open();
		const { w, key } = x;

		// No evaluator answers: the evaluation did not run and the task waits in needs_human.
		await x.built();
		expect(w.stageOf(key)).toBe("needs_human");
		expect(w.dataOf(key).reason).toMatch(/^Evaluator did not run/);

		// Before the pause is over nothing happens.
		await w.time(OUTAGE_DELAY_MS - MINUTE);
		expect(w.stageOf(key)).toBe("needs_human");
		expect(retries(x)).toBe(0);

		// After it, the engine repeats the evaluation; this time it answers and the task moves on.
		x.verdicts.push(doneReport);
		await w.time(2 * MINUTE);
		expect(retries(x)).toBe(1);
		expect(w.stageOf(key)).not.toBe("needs_human");
		expect(w.dataOf(key).reason ?? "").not.toMatch(/did not run/);
	});

	it("gives up after a few retries and leaves the task to a person", {
		timeout: 240_000,
	}, async () => {
		const x = await open();
		const { w, key } = x;

		await x.built();

		for (let round = 0; round <= MAX_OUTAGE_RETRIES; round++) {
			await w.time(MINUTE);
			await w.time(OUTAGE_DELAY_MS);
		}

		expect(retries(x)).toBe(MAX_OUTAGE_RETRIES);
		expect(w.stageOf(key)).toBe("needs_human");
	});

	it("never retries a stop that is not an outage", async () => {
		const x = await open();
		const { w, key } = x;

		await x.click("stop");
		const stage = w.stageOf(key);

		await w.time(OUTAGE_DELAY_MS * 3);
		expect(retries(x)).toBe(0);
		expect(w.stageOf(key)).toBe(stage);
	});
});
