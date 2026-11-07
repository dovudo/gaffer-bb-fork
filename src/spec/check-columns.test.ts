import { describe, expect, it } from "vitest";
import { checkColumns } from "./check-columns.js";
import { linesOf, minimalSpec } from "./test-spec.js";
import type { FlowSpec } from "./types.js";

const withColumns = (...stages: string[]): FlowSpec => ({
	...minimalSpec(),
	columns: stages.map((stage) => ({ stage, title: stage, icon: "circle" })),
});

const lines = (spec: FlowSpec) => linesOf(checkColumns(spec));

describe("checkColumns", () => {
	it("accepts one column per stage", () => {
		expect(checkColumns(minimalSpec())).toEqual([]);
	});

	it("rejects unknown and repeated stages, then missing ones", () => {
		expect(lines(withColumns("nowhere", "todo", "todo"))).toEqual([
			'columns.0.stage: unknown stage "nowhere"',
			'columns.2.stage: stage "todo" is listed twice',
			'columns: stage "needs_human" has no column',
		]);
	});

	it("tests own stage keys only", () => {
		expect(lines(withColumns("constructor", "todo", "needs_human"))).toEqual([
			'columns.0.stage: unknown stage "constructor"',
		]);
	});
});
