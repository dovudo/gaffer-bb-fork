import { afterEach, describe, expect, it, vi } from "vitest";
import {
	MAX_OUTAGE_RETRIES,
	OUTAGE_DELAY_MS,
} from "../../src/engine/outage.js";
import { WINDOW_MS } from "../../src/notify/index.js";
import { type E2e, MINUTE, V5 } from "./e2e-world.js";
import { type QueueWorld, queueWorld } from "./queue-world.js";
import { type WaitWorld, waitWorld } from "./wait-world.js";

// A stop Gaffer heals by itself is not announced: no toast and chime (the status message) and no push. Once it
// gives up, the stop is announced like any other (ADR 0045, ADR 0066).
vi.setConfig({ testTimeout: 120_000 });

let current: QueueWorld | undefined;
let waits: WaitWorld | undefined;

afterEach(() => {
	current?.w.cleanup();
	waits?.w.cleanup();
	waits = undefined;
});

// The stages of the status messages (toast and chime) the engine publishes from now on.
const record = (w: E2e) => {
	const statuses: string[] = [];

	w.v.engine.publish = (channel, payload) => {
		if (
			channel === "gaffer-task-status" &&
			typeof payload === "object" &&
			payload !== null &&
			"status" in payload
		) {
			statuses.push(String(payload.status));
		}
	};

	return statuses;
};

const open = async () => {
	current = await queueWorld({ flow: V5 });

	return { x: current, statuses: record(current.w) };
};

const stop = async (x: QueueWorld, key: string, reason: string) => {
	x.w.v.fake.enter(x.w.coreOf(key).id, "needs_human");
	x.w.coreOf(key).data.reason = reason;
	await x.w.settle();
};

const pushedAbout = (w: E2e) =>
	w.pushed.map((message) => JSON.stringify(message)).join("\n");

describe("a stop Gaffer heals by itself", () => {
	it("a merge conflict is announced only when Gaffer stops resolving it", async () => {
		const { x, statuses } = await open();
		const key = x.task("a");

		await x.drag(key);
		await stop(x, key, "merge conflict in: src/a.ts");
		await stop(x, key, "merge conflict in: src/b.ts");
		await x.w.time(WINDOW_MS * 2);

		expect(x.w.stageOf(key)).toBe("building");
		expect(statuses).not.toContain("needs_human");
		expect(pushedAbout(x.w)).not.toContain(key);

		await stop(x, key, "merge conflict in: src/c.ts");
		await x.w.time(WINDOW_MS * 2);

		expect(x.w.stageOf(key)).toBe("needs_human");
		expect(statuses).toContain("needs_human");
		expect(pushedAbout(x.w)).toContain(key);
	});

	it("an outage is announced only after the last retry", {
		timeout: 240_000,
	}, async () => {
		current = undefined;
		waits = await waitWorld({ settings: { humanCheck: "gated" } });
		const { w, key } = waits;
		const statuses = record(w);

		await waits.click("start");
		// No evaluator answers: the evaluation did not run, an outage Gaffer retries by itself.
		await waits.built();
		await w.time(WINDOW_MS * 1.5);

		expect(w.stageOf(key)).toBe("needs_human");
		expect(statuses).not.toContain("needs_human");
		expect(pushedAbout(w)).not.toContain(key);

		for (let round = 0; round <= MAX_OUTAGE_RETRIES; round++) {
			await w.time(MINUTE);
			await w.time(OUTAGE_DELAY_MS);
		}

		await w.time(WINDOW_MS * 2);

		expect(w.stageOf(key)).toBe("needs_human");
		expect(statuses).toContain("needs_human");
		expect(pushedAbout(w)).toContain(key);
	});

	it("any other stop is announced at once", async () => {
		const { x, statuses } = await open();
		const key = x.task("a");

		await x.drag(key);
		await stop(x, key, "verify failed after 3 attempts: tests");
		await x.w.time(WINDOW_MS * 2);

		expect(statuses).toContain("needs_human");
		expect(pushedAbout(x.w)).toContain(key);
	});
});
