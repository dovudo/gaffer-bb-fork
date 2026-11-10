import { describe, expect, it } from "vitest";
import { roundLimitOf } from "./index.js";

describe("roundLimitOf", () => {
	it("is a third of the project's budget", () => {
		expect(roundLimitOf(null, 900_000, 3_000_000)).toBe(300_000);
		expect(roundLimitOf(undefined, 1_000_000, 3_000_000)).toBe(333_333);
	});

	it("is a third of the task's own limit when it has one", () => {
		expect(roundLimitOf(600_000, 900_000, 3_000_000)).toBe(200_000);
	});

	it("is the setting when there is no budget at all", () => {
		expect(roundLimitOf(null, null, 3_000_000)).toBe(3_000_000);
		expect(roundLimitOf(undefined, null, 500_000)).toBe(500_000);
	});

	it("is never zero", () => {
		expect(roundLimitOf(null, 2, 3_000_000)).toBe(1);
	});
});
