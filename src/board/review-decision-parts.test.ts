import { describe, expect, it } from "vitest";
import { contractOf } from "../contract/fixtures.js";
import { doneLines, risksOf, stepsOf } from "./review-decision-parts.js";

describe("the decision packet's parts (ADR 0084)", () => {
	it("says what was done in at most three lines of the builder's last message, else the goal", () => {
		expect(
			doneLines(
				"## Done\n\n- wrote the job\n- added tests\n- docs\n- more",
				undefined,
			),
		).toEqual(["Done", "wrote the job", "added tests"]);
		expect(doneLines("", contractOf())).toEqual([contractOf().goal]);
	});

	it("lists the criteria left to the owner as steps when the evaluator gave none", () => {
		expect(stepsOf(undefined, contractOf())).toEqual({
			steps: [
				{
					step: "The report job is scheduled for 09:00",
					expected: "read the scheduler config",
				},
				{
					step: "The report renders without errors",
					expected: "npm run report -- --dry",
				},
			],
			fallbackSteps: true,
		});
	});

	it("names the largest changes when the evaluator named no risky file, and says so", () => {
		const files = [
			{ path: "a.ts", added: 1, removed: 0 },
			{ path: "b.ts", added: 40, removed: 2 },
			{ path: "c.ts", added: 5, removed: 5 },
		];

		expect(risksOf(undefined, files)).toEqual({
			risks: [
				{ file: "b.ts", why: "крупнейшее изменение (+40 −2)" },
				{ file: "c.ts", why: "крупнейшее изменение (+5 −5)" },
			],
			fallbackRisks: true,
		});
		expect(
			risksOf(
				{ sha: null, caveats: [], risks: [{ file: "x.ts", why: "money" }] },
				files,
			),
		).toEqual({
			risks: [{ file: "x.ts", why: "money" }],
			fallbackRisks: false,
		});
	});
});
