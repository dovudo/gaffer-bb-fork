import { describe, expect, it } from "vitest";
import { formatTokens, newLimitIssue } from "./tokens.js";

describe("tokens", () => {
	it("formats counts for a card", () => {
		expect(formatTokens(950)).toBe("950");
		expect(formatTokens(12_300)).toBe("12.3k");
		expect(formatTokens(250_000)).toBe("250k");
		expect(formatTokens(1_000)).toBe("1k");
		expect(formatTokens(1_200_000)).toBe("1.2M");
	});

	it("checks a new limit against what is used", () => {
		expect(newLimitIssue("5000", 1200)).toBeNull();
		expect(newLimitIssue("1200", 1200)).toMatch(/above 1200/);
		expect(newLimitIssue("abc", 1)).toMatch(/whole number/);
		expect(newLimitIssue("", 1)).toMatch(/whole number/);
	});
});
