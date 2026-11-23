import { describe, expect, it, vi } from "vitest";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { fakeThreads } from "../threads/index.js";
import { createWatchdog } from "./service.js";

const HOUR = 3_600_000;

const setup = () => {
	const test = createVersionedEngine();
	const clock = { now: 0 };
	const listStageVisits = vi.fn(() => []);
	const watchdog = createWatchdog({
		engine: () => test.engine,
		store: { ...test.store, listStageVisits },
		threads: fakeThreads().threads,
		ended: async () => {},
		config: async () => ({ afterMs: 4 * HOUR, everyMs: HOUR }),
		now: () => clock.now,
		warn: () => {},
	});

	return { test, clock, listStageVisits, watchdog };
};

describe("createWatchdog", () => {
	it("looks for the first time one interval after the start, then at most every interval", async () => {
		const { clock, listStageVisits, watchdog } = setup();

		await watchdog.pass();
		expect(listStageVisits).not.toHaveBeenCalled();

		clock.now = HOUR - 1;
		await watchdog.pass();
		expect(listStageVisits).not.toHaveBeenCalled();

		clock.now = HOUR;
		await watchdog.pass();
		expect(listStageVisits).toHaveBeenCalledTimes(1);

		clock.now = HOUR + 30 * 60_000;
		await watchdog.pass();
		expect(listStageVisits).toHaveBeenCalledTimes(1);

		clock.now = 2 * HOUR;
		await watchdog.pass();
		expect(listStageVisits).toHaveBeenCalledTimes(2);
	});

	it("does not look without an engine", async () => {
		const { clock, listStageVisits, watchdog, test } = setup();
		const engineless = createWatchdog({
			engine: () => null,
			store: { ...test.store, listStageVisits },
			threads: fakeThreads().threads,
			ended: async () => {},
			config: async () => ({ afterMs: HOUR, everyMs: HOUR }),
			now: () => clock.now,
			warn: () => {},
		});

		await engineless.pass();
		clock.now = 2 * HOUR;
		await engineless.pass();
		await watchdog.pass();

		expect(listStageVisits).not.toHaveBeenCalled();
	});
});
