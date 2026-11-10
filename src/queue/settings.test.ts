import { describe, expect, it } from "vitest";
import {
	DEFAULT_MAX_RUNNING_TOTAL,
	QUEUE_SETTINGS,
	queueConfig,
} from "./settings.js";

describe("queueConfig", () => {
	it("defaults to 4 running in total", () => {
		expect(queueConfig({})).toEqual({ maxTotal: 4 });
		expect(DEFAULT_MAX_RUNNING_TOTAL).toBe(4);
		expect(QUEUE_SETTINGS.maxRunningTotal.default).toBe(4);
	});

	it("keeps whole numbers, 0 included (every queue manual)", () => {
		expect(queueConfig({ maxRunningTotal: 0 }).maxTotal).toBe(0);
		expect(queueConfig({ maxRunningTotal: 9 }).maxTotal).toBe(9);
	});

	it("reads junk as the default, never as off", () => {
		for (const value of [-1, 1.5, Number.NaN, null]) {
			expect(queueConfig({ maxRunningTotal: value }).maxTotal).toBe(4);
		}
	});
});
