import { describe, expect, it } from "vitest";
import { clipQuestion, MAX_QUESTION } from "./ask.js";

describe("clipQuestion", () => {
	it("leaves a question up to the limit alone", () => {
		const exact = "é".repeat(MAX_QUESTION);

		expect(clipQuestion("Where is the key?")).toBe("Where is the key?");
		expect(clipQuestion(exact)).toBe(exact);
	});

	it("cuts a longer one at the limit and says how much was dropped", () => {
		const clipped = clipQuestion("x".repeat(MAX_QUESTION + 345));

		expect(clipped.startsWith("x".repeat(MAX_QUESTION))).toBe(true);
		expect(clipped).toBe(`${"x".repeat(MAX_QUESTION)}… [truncated: 345 chars]`);
	});
});
