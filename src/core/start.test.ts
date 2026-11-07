import { afterEach, describe, expect, it, vi } from "vitest";
import { runCore } from "./start.js";
import { getRuntime } from "./state.js";
import { type Core, CoreStatus, type CoreSteps } from "./types.js";

afterEach(() => {
	globalThis.gafferBbCore = undefined;
});

const fakeSteps = (calls: string[], startCore?: Core["startCore"]) => {
	const core = {
		startCore:
			startCore ??
			vi.fn(async () => {
				calls.push("core start");

				return { stop: async () => void calls.push("core stop") };
			}),
	};
	const steps: CoreSteps = {
		load: async () => {
			calls.push("load");

			return core;
		},
		startPostgres: async () => {
			calls.push("postgres start");

			return {
				databaseUrl: "postgres://fake",
				stop: async () => void calls.push("postgres stop"),
			};
		},
	};

	return steps;
};

describe("runCore", () => {
	it("starts postgres then the core, and stops them in reverse on abort", async () => {
		const calls: string[] = [];
		const controller = new AbortController();
		const running = runCore(fakeSteps(calls), controller.signal);

		await vi.waitFor(() => expect(getRuntime().status).toBe(CoreStatus.Ready));
		expect(calls).toEqual(["load", "postgres start", "core start"]);

		controller.abort();
		await running;

		expect(calls).toEqual([
			"load",
			"postgres start",
			"core start",
			"core stop",
			"postgres stop",
		]);
		expect(getRuntime()).toEqual({
			status: CoreStatus.Stopped,
			message: "stopped",
		});
	});

	it("reports the failure and still stops postgres", async () => {
		const calls: string[] = [];
		const failing = vi.fn(async () => {
			throw new Error("boom");
		});

		await runCore(fakeSteps(calls, failing), new AbortController().signal);

		expect(calls).toEqual(["load", "postgres start", "postgres stop"]);
		expect(getRuntime()).toEqual({
			status: CoreStatus.Failed,
			message: "failed: boom",
		});
	});

	it("reports a load failure", async () => {
		const steps: CoreSteps = {
			load: async () => {
				throw new Error("no dist");
			},
			startPostgres: async () => {
				throw new Error("unreachable");
			},
		};

		await runCore(steps, new AbortController().signal);

		expect(getRuntime().message).toBe("failed: no dist");
	});
});
