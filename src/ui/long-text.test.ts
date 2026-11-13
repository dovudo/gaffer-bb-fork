import { describe, expect, it } from "vitest";
import { isLongText, LONG_CHARS, LONG_LINES } from "./long-text.js";

describe("isLongText", () => {
	it("is false up to the limits and true past either of them", () => {
		expect(isLongText("short")).toBe(false);
		expect(isLongText("x".repeat(LONG_CHARS))).toBe(false);
		expect(isLongText("x".repeat(LONG_CHARS + 1))).toBe(true);
		expect(isLongText(Array(LONG_LINES).fill("a").join("\n"))).toBe(false);
		expect(
			isLongText(
				Array(LONG_LINES + 1)
					.fill("a")
					.join("\n"),
			),
		).toBe(true);
	});
});
