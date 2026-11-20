import { afterEach, describe, expect, it, vi } from "vitest";
import { startOrStop } from "./postgres.js";
import { type RetryClock, retryDelay, runCoreRetrying } from "./retry.js";
import { getRuntime } from "./state.js";
import { CoreStatus, type CoreSteps } from "./types.js";

afterEach(() => {
	globalThis.gafferBbCore = undefined;
});

// A core whose first `fails` starts throw, as DBOS does when Postgres does not take connections in time.
const flakySteps = (fails: number, calls: string[]): CoreSteps => {
	let tries = 0;

	return {
		load: async () => ({
			startCore: async () => {
				tries += 1;

				if (tries <= fails) {
					throw new Error(
						"Unable to connect to system database: timeout expired",
					);
				}

				calls.push("core start");

				return { stop: async () => void calls.push("core stop") };
			},
		}),
		startPostgres: async () => {
			calls.push("postgres start");

			return {
				databaseUrl: "postgres://fake",
				stop: async () => void calls.push("postgres stop"),
			};
		},
	};
};

const fakeClock = (onSleep: () => void = () => {}) => {
	const slept: number[] = [];
	const messages: (string | null)[] = [];
	const clock: RetryClock = {
		now: () => 0,
		sleep: async (ms) => {
			slept.push(ms);
			messages.push(getRuntime().message);
			onSleep();
		},
	};

	return { clock, slept, messages };
};

describe("runCoreRetrying", () => {
	it("pauses 5 s, 15 s, 45 s, then every 2 minutes", () => {
		expect([1, 2, 3, 4, 9].map(retryDelay)).toEqual([
			5_000, 15_000, 45_000, 120_000, 120_000,
		]);
	});

	it("tries again after a failed start, with Postgres started anew, until it runs", async () => {
		const calls: string[] = [];
		const controller = new AbortController();
		const { clock, slept, messages } = fakeClock();
		const running = runCoreRetrying(
			flakySteps(3, calls),
			controller.signal,
			clock,
		);

		await vi.waitFor(() => expect(getRuntime().status).toBe(CoreStatus.Ready));
		expect(slept).toEqual([5_000, 15_000, 45_000]);
		expect(messages[0]).toBe(
			"failed: Unable to connect to system database: timeout expired; retrying at 1970-01-01T00:00:05.000Z (retry 1)",
		);
		expect(messages[2]).toMatch(
			/retrying at 1970-01-01T00:00:45\.000Z \(retry 3\)$/,
		);
		expect(calls.filter((call) => call === "postgres start")).toHaveLength(4);
		expect(calls.filter((call) => call === "postgres stop")).toHaveLength(3);

		controller.abort();
		await running;
		expect(getRuntime().status).toBe(CoreStatus.Stopped);
	});

	it("says which start comes next and when, while it waits (ADR 0076)", async () => {
		const controller = new AbortController();
		const retries: unknown[] = [];
		const clock: RetryClock = {
			now: () => 1_000,
			sleep: async () => {
				retries.push(getRuntime().retry);

				if (retries.length === 2) {
					controller.abort();
				}
			},
		};

		await runCoreRetrying(flakySteps(99, []), controller.signal, clock);

		expect(retries).toEqual([
			{ attempt: 2, at: 6_000 },
			{ attempt: 3, at: 16_000 },
		]);
	});

	it("stops retrying when the plugin stops", async () => {
		const controller = new AbortController();
		const { clock, slept } = fakeClock(() => controller.abort());

		await runCoreRetrying(flakySteps(99, []), controller.signal, clock);

		expect(slept).toEqual([5_000]);
		expect(getRuntime().status).toBe(CoreStatus.Failed);
	});
});

describe("startOrStop", () => {
	it("stops a Postgres whose start failed, and passes the error on", async () => {
		const stop = vi.fn(async () => {});
		const server = {
			start: async () => {
				throw new Error("timed out");
			},
			stop,
		};

		await expect(startOrStop(server)).rejects.toThrow("timed out");
		expect(stop).toHaveBeenCalledOnce();
	});
});
