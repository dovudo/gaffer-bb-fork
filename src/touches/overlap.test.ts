import { describe, expect, it } from "vitest";
import { overlap } from "./overlap.js";

describe("overlap", () => {
	it.each([
		[
			["scripts/evaluate-reports.ts"],
			["scripts/"],
			"scripts/evaluate-reports.ts",
		],
		[["./src/a"], ["src/a/b.ts"], "./src/a"],
		[
			["test/fixtures/replay/**"],
			["test/fixtures/replay/one.json"],
			"test/fixtures/replay/**",
		],
		[["src/*.ts"], ["src/x/**"], "src/*.ts"],
		[["**"], ["anything"], "**"],
	])("%j and %j share files", (left, right, found) => {
		expect(overlap(left, right)).toBe(found);
	});

	it.each([
		[["src/a"], ["src/ab.ts"]],
		[["src/plan/"], ["src/queue/"]],
		["unknown", ["src/"]],
		[["src/"], "unknown"],
		[null, ["src/"]],
	] as const)("%j and %j do not", (left, right) => {
		expect(overlap(left === null ? null : left, right)).toBeNull();
	});
});
