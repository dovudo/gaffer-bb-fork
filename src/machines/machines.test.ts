import { describe, expect, it, vi } from "vitest";
import { durationText } from "../engine/index.js";
import { machineStatus, machineWaitLimitMs } from "./index.js";

const HOUR = 60 * 60_000;

describe("bb's machines (ADR 0087)", () => {
	it("answers connected, away and unknown from one list read per 10 seconds", async () => {
		let now = 0;
		const list = vi.fn(async () => [
			{ id: "h1", name: "build-server", status: "connected" },
			{ id: "h2", name: "laptop", status: "disconnected" },
		]);
		const machines = machineStatus({
			list,
			now: () => now,
			waitLimitMs: async () => HOUR,
		});

		expect(await machines.online("h1")).toBe(true);
		expect(await machines.online("h2")).toBe(false);
		expect(await machines.online("h3")).toBeNull();
		expect(await machines.name("h1")).toBe("build-server");
		expect(list).toHaveBeenCalledTimes(1);
		now = 10_000;
		await machines.online("h1");
		expect(list).toHaveBeenCalledTimes(2);
	});

	it("is unknown when bb cannot be read", async () => {
		const machines = machineStatus({
			list: async () => {
				throw new Error("bb down");
			},
			now: () => 0,
			waitLimitMs: async () => HOUR,
		});

		expect(await machines.online("h1")).toBeNull();
		expect(await machines.name("h1")).toBeNull();
	});

	it("reads the wait limit in hours, with the default for a bad value", () => {
		expect(machineWaitLimitMs({ machineWaitHours: 4 })).toBe(4 * HOUR);
		expect(machineWaitLimitMs({ machineWaitHours: -1 })).toBe(2 * HOUR);
		expect(machineWaitLimitMs({})).toBe(2 * HOUR);
	});

	it("says a wait in minutes and hours", () => {
		expect(
			[30_000, 12 * 60_000, 2 * HOUR, 2 * HOUR + 5 * 60_000].map(durationText),
		).toEqual(["1 мин", "12 мин", "2 ч", "2 ч 5 мин"]);
	});
});
