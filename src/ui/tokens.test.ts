import { describe, expect, it } from "vitest";
import {
	formatTokens,
	goalSpendLine,
	newLimitIssue,
	tokensNear,
} from "./tokens.js";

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

describe("the token chips (ADR 0076)", () => {
	it("turn amber from 80% of the budget, and say a goal's total", () => {
		expect(tokensNear(799, 1000)).toBe(false);
		expect(tokensNear(800, 1000)).toBe(true);
		expect(tokensNear(5000, null)).toBe(false);
		expect(
			goalSpendLine({ total: 23_400_000, nearLimit: 2, budget: 30_000_000 }),
		).toBe("Токены цели: 23.4M из 30M · 2 задачи у предела бюджета");
		expect(goalSpendLine({ total: 950, nearLimit: 0, budget: null })).toBe(
			"Токены цели: 950",
		);
	});
});
