import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseFlowSpec } from "../spec/index.js";

describe("flows-proposed/planner.flow.json", () => {
	it("is a valid flow spec with the planning stages", () => {
		const raw = JSON.parse(
			readFileSync(
				new URL("../../flows-proposed/planner.flow.json", import.meta.url),
				"utf8",
			),
		);
		const parsed = parseFlowSpec(raw);

		expect("issues" in parsed ? parsed.issues : []).toEqual([]);
		expect(Object.keys(raw.stages)).toEqual(
			expect.arrayContaining(["planning", "plan_review", "epic"]),
		);
	});
});
