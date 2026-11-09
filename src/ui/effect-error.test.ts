import { describe, expect, it } from "vitest";
import { effectErrorLine } from "./effect-error.js";
import { needsYou } from "./needs-you.js";

describe("effectErrorLine", () => {
	it("says which effect failed and why, on one line", () => {
		expect(
			effectErrorLine({ effect: "openPr", message: "gh failed\n  exit 1" }),
		).toBe("Effect openPr failed: gh failed exit 1");
	});

	it("cuts a long message", () => {
		const line = effectErrorLine({ effect: "gate", message: "x".repeat(500) });

		expect(line.length).toBeLessThan(200);
		expect(line.endsWith("…")).toBe(true);
	});
});

describe("a failed effect needs you", () => {
	it("whatever the stage, as long as the error is there", () => {
		const error = { effect: "gate", message: "boom" };

		expect(needsYou({ attention: false, effectError: error })).toBe(true);
		expect(needsYou({ attention: false, effectError: null })).toBe(false);
		expect(needsYou({ attention: false })).toBe(false);
	});
});
