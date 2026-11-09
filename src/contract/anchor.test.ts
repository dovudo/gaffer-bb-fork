import { describe, expect, it } from "vitest";
import { anchorBlock } from "./anchor.js";
import { contractOf } from "./fixtures.js";
import { CriterionStatus } from "./types.js";
import { progressLine } from "./view.js";

describe("anchorBlock", () => {
	it("renders goal, out of scope, criteria with statuses and gates, in that order", () => {
		const value = contractOf();
		const [first, second] = value.criteria;

		if (!first || !second) {
			throw new Error("fixture");
		}

		const text = anchorBlock({
			...value,
			criteria: [
				{ ...first, status: CriterionStatus.Passed, evidence: "ok" },
				second,
			],
		});

		expect(text).toBe(
			[
				"### Goal (fixed: do not redefine it)",
				"",
				"Daily report is sent to the team at 09:00",
				"",
				"### Out of scope (fixed: do not touch)",
				"",
				"- Changing the report layout",
				"",
				"### Criteria",
				"",
				"- c1 [passed] The report job is scheduled for 09:00 (check: inspect: read the scheduler config)",
				"- c2 [pending] The report renders without errors (check: command: npm run report -- --dry)",
				"",
				"### Gates (a person does these; never perform them yourself)",
				"",
				"- send: the first real send to the team",
			].join("\n"),
		);
	});

	it("says so when nothing is out of scope and there are no gates, and leaves evidence out", () => {
		const value = contractOf();
		const text = anchorBlock({
			...value,
			outOfScope: [],
			gates: [],
			criteria: value.criteria.map((item) => ({ ...item, evidence: "SECRET" })),
		});

		expect(text).toContain("Nothing is listed.");
		expect(text).toMatch(/Gates[^\n]*\n\nNone\.$/);
		expect(text).not.toContain("SECRET");
	});

	it("is the same text for the same contract, whatever else changed", () => {
		const value = contractOf();

		expect(anchorBlock({ ...value, assumptions: ["x"], runbook: "y" })).toBe(
			anchorBlock(value),
		);
	});
});

describe("progressLine", () => {
	it("counts passed and failed criteria", () => {
		const value = contractOf();
		const [first, second] = value.criteria;

		if (!first || !second) {
			throw new Error("fixture");
		}

		expect(progressLine(value)).toBe("0 of 2 passed");
		expect(
			progressLine({
				...value,
				criteria: [
					{ ...first, status: CriterionStatus.Passed },
					{ ...second, status: CriterionStatus.Failed },
				],
			}),
		).toBe("1 of 2 passed, 1 failed");
	});
});
