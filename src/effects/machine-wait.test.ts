import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakePorts } from "../../test/fakes/ports.js";
import type { BoardData } from "../flow/index.js";
import { machineAware } from "./machine-aware.js";
import { backoffOf, hostOf, linkLost, waitForMachine } from "./machine-wait.js";

const LOST = "git rev-parse HEAD: machine host_a: Host is not connected";
const MINUTE = 60_000;

describe("the wait for a machine (ADR 0087)", () => {
	it("backs off at once, then 1, 2, 4, 8 and every 15 minutes", () => {
		expect([1, 2, 3, 4, 5, 6, 9].map(backoffOf)).toEqual(
			[0, 1, 2, 4, 8, 15, 15].map((minutes) => minutes * MINUTE),
		);
	});

	it("tells a lost host call from a failure that only mentions one", () => {
		expect(linkLost(LOST)).toBe(true);
		expect(
			linkLost("machine host_a: Timed out waiting for command result"),
		).toBe(true);
		expect(
			linkLost(
				"FAIL x.test.ts\nmachine host_a: Host is not connected\n1 failed",
			),
		).toBe(false);
		expect(hostOf(LOST)).toBe("host_a");
	});

	it("keeps the start of an outage within one stage visit and starts anew in another", async () => {
		const ports = fakePorts({ now: () => 5 * MINUTE });
		const earlier = {
			hostId: "host_a",
			since: MINUTE,
			lastAt: 2 * MINUTE,
			tries: 2,
			nextAt: 3 * MINUTE,
			why: LOST,
			visit: 0,
			told: true,
		};
		const same = await waitForMachine(
			ports,
			fakeContext({ taskId: "t1", machineWait: earlier }),
			LOST,
		);

		expect(same.goto).toBeUndefined();
		expect(same.data?.({ taskId: "t1" }).machineWait).toEqual({
			...earlier,
			lastAt: 5 * MINUTE,
			tries: 3,
			nextAt: 7 * MINUTE,
		});

		const moved = await waitForMachine(
			ports,
			fakeContext({ taskId: "t1", machineWait: { ...earlier, visit: 7 } }),
			LOST,
		);

		expect(moved.data?.({ taskId: "t1" }).machineWait).toMatchObject({
			since: 5 * MINUTE,
			tries: 1,
			told: false,
		});
	});
});

describe("machineAware", () => {
	const wait = {
		hostId: "host_a",
		since: 0,
		lastAt: 0,
		tries: 1,
		nextAt: 0,
		why: LOST,
		visit: 0,
		told: true,
	};
	const passing = {
		run: async () => ({
			goto: "review",
			data: (latest: BoardData) => ({ ...latest, attempts: 0 }),
		}),
	};

	it("closes the outage with one line and clears the wait, once across a replay", async () => {
		const ports = fakePorts({
			now: () => 23 * MINUTE,
			machines: { name: async () => "build-server" },
		});
		const effect = machineAware(ports, passing);
		const context = fakeContext({ taskId: "t1", machineWait: wait });
		const result = await effect.run(context);

		await effect.run(context.rerun());
		expect(result.goto).toBe("review");
		expect(result.data?.({ taskId: "t1", machineWait: wait })).toEqual({
			taskId: "t1",
			attempts: 0,
			machineWait: null,
		});
		expect(ports.comment).toHaveBeenCalledTimes(1);
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			"Gaffer: сервер build-server вернулся через 23 мин, продолжаю",
		);
	});

	it("passes another wait and a run without a wait through untouched", async () => {
		const ports = fakePorts();
		const waiting = machineAware(ports, {
			run: (run) => waitForMachine(ports, run, LOST),
		});
		const plain = vi.fn(passing.run);

		await waiting.run(fakeContext({ taskId: "t1", machineWait: wait }));
		expect(
			await machineAware(ports, { run: plain }).run(
				fakeContext({ taskId: "t1" }),
			),
		).toMatchObject({ goto: "review" });
		expect(ports.comment).not.toHaveBeenCalled();
	});

	it("only clears a wait left over from an earlier stage visit", async () => {
		const ports = fakePorts();
		const result = await machineAware(ports, passing).run(
			fakeContext({ taskId: "t1", machineWait: { ...wait, visit: 9 } }),
		);

		expect(result.data?.({ taskId: "t1" }).machineWait).toBeNull();
		expect(ports.comment).not.toHaveBeenCalled();
	});
});
