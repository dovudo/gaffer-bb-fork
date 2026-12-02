import { describe, expect, it } from "vitest";
import { CoreState, type EngineHealthView } from "../engine-health/types.js";
import { healthBlocking, healthLines } from "./health-strip.js";

const at = (hours: number, minutes: number) =>
	new Date(2026, 10, 20, hours, minutes).getTime();

const ready: EngineHealthView["core"] = {
	state: CoreState.Ready,
	message: null,
	attempt: null,
	nextAt: null,
};

const machine = (waiting: number, drops: number) => ({
	machine: "host-1",
	machineName: "build-server",
	projects: ["TP"],
	waiting,
	since: waiting > 0 ? at(11, 44) : null,
	drops,
	errors: [],
});

describe("the health strip (ADR 0076)", () => {
	it("says nothing when all is well, or the link only flickered", () => {
		expect(healthLines({ core: ready, machines: [] })).toEqual([]);
		expect(healthLines({ core: ready, machines: [machine(0, 4)] })).toEqual([]);
	});

	it("names the engine's next start", () => {
		const view = {
			core: {
				state: CoreState.Failed,
				message: "failed",
				attempt: 4,
				nextAt: at(19, 24),
			},
			machines: [],
		};

		expect(healthLines(view)).toEqual([
			"Движок запускается (попытка 3, следующая в 19:24)",
		]);
		expect(healthBlocking(view)).toBe(true);
	});

	it("names the machine the tasks wait for, and a link that keeps dropping", () => {
		expect(healthLines({ core: ready, machines: [machine(3, 20)] })).toEqual([
			"Машина проекта build-server недоступна с 11:44 — 3 задачи ждут связи, Gaffer повторит сам",
		]);
		expect(healthLines({ core: ready, machines: [machine(0, 14)] })).toEqual([
			"Связь с build-server рвалась 14 раз за час",
		]);
		expect(healthBlocking({ core: ready, machines: [machine(0, 14)] })).toBe(
			false,
		);
	});
});
