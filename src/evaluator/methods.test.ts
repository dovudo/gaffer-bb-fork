import { describe, expect, it } from "vitest";
import { contractOf } from "../contract/fixtures.js";
import { CriterionStatus, Priority } from "../contract/index.js";
import { analysisText } from "./analysis.js";
import { decide } from "./decide.js";
import { NOW, reportOf, withStatus } from "./fixtures.js";
import { movedNothing, openIds, passedIds } from "./progress.js";
import { judge } from "./validate.js";

const FRESH = withStatus(CriterionStatus.Pending, CriterionStatus.Pending);
const withWant = (value = FRESH) => ({
	...value,
	criteria: value.criteria.map((item, index) => ({
		...item,
		priority: index === 1 ? Priority.Want : Priority.Must,
	})),
});
const start = { round: 1, pivoted: false };
const errors = (report: unknown, contract = FRESH, context: object = start) => {
	const judged = judge(contract, report, { ...start, ...context }, NOW);

	return judged.ok ? [] : judged.errors;
};

const analysis = () => ({
	what: { is: "c1 stays failed", isNot: "c2 passes" },
	where: { is: "report job", isNot: "scheduler" },
	when: { is: "since round 1", isNot: "before" },
	extent: { is: "1 of 2", isNot: "all" },
	cause: "missing variable",
	test: "run it with the variable set",
});
const TRIZ =
	"Different approach required: the previous approach did not move c1. Contradiction: more retries hide the failure but slow every run. Ideal final result: the failure reports itself without extra retries. Try: inversion, let the job report itself (c1)";

describe("wants in the verdict", () => {
	it("allows done with a failed want", () => {
		const report = reportOf(["passed", "failed"]);

		expect(errors(report, withWant())).toEqual([]);
	});

	it("refuses done with a failed must, naming the must", () => {
		const report = reportOf(["failed", "passed"]);

		expect(errors(report, withWant())).toEqual([
			expect.stringContaining("done is refused: c1 is failed"),
		]);
	});

	it("refuses done with a failed must when all are musts (as before)", () => {
		expect(errors(reportOf(["passed", "failed"]))).toEqual([
			expect.stringContaining("done is refused: c2 is failed"),
		]);
	});

	it("leaves wants out of the progress counts and the stall rule", () => {
		const before = withWant();
		const after = withWant(
			withStatus(CriterionStatus.Pending, CriterionStatus.Passed),
		);

		expect(passedIds(after)).toEqual([]);
		expect(openIds(after)).toEqual(["c1"]);
		expect(movedNothing(before, after)).toBe(true);
	});

	it("counts a want as progress in no case but a must as progress always", () => {
		const must = withStatus(CriterionStatus.Pending, CriterionStatus.Passed);

		expect(movedNothing(FRESH, must)).toBe(false);
	});
});

describe("analysis on a stop", () => {
	const flat = (over: object = {}) =>
		reportOf(["failed", "failed"], {
			verdict: "continue",
			next: "again c1",
			...over,
		});

	it("is required for a second round that moved nothing", () => {
		const context = { round: 3, pivoted: true, stalled: 1 };

		expect(errors(flat(), FRESH, context)).toEqual([
			expect.stringContaining("analysis is required"),
		]);
		expect(errors(flat({ analysis: analysis() }), FRESH, context)).toEqual([]);
	});

	it("is required in the last round and for a second major drift", () => {
		expect(
			errors(flat({ next: TRIZ }), FRESH, { round: 6, maxRounds: 6 }),
		).toEqual([expect.stringContaining("the rounds are used up")]);

		const major = flat({ drift: "major", driftNote: "x.ts" });

		expect(
			errors(major, FRESH, {
				round: 3,
				pivoted: true,
				majorDrift: 1,
				stalled: 1,
			}),
		).toEqual([expect.stringContaining("analysis is required")]);
	});

	it("is not required when the loop goes on", () => {
		expect(errors(flat({ next: TRIZ }))).toEqual([]);
		expect(
			errors(
				reportOf(["passed", "failed"], { verdict: "continue", next: "c2" }),
				FRESH,
				{ round: 5, maxRounds: 6 },
			),
		).toEqual([]);
		expect(
			errors(reportOf(["passed", "passed"]), FRESH, { round: 6, maxRounds: 6 }),
		).toEqual([]);
	});

	it("is written into the stop reason, and the table is rendered", () => {
		const verdict = { ...reportOf(["failed", "failed"]), analysis: analysis() };
		const decision = decide({
			before: FRESH,
			after: withStatus(CriterionStatus.Failed, CriterionStatus.Failed),
			verdict: {
				...verdict,
				verdict: "continue",
				next: "again c1",
				blocking: true,
				gate: false,
				waitUntil: null,
				waitFor: null,
				question: null,
				driftNote: null,
			} as never,
			data: { evalStalled: 1, evalPivoted: true } as never,
			round: 3,
			maxRounds: 6,
		});

		expect(decision.route).toMatchObject({
			to: "human",
			reason: expect.stringContaining("most likely cause: missing variable"),
		});
		expect(analysisText(analysis())).toContain(
			"| What | c1 stays failed | c2 passes |",
		);
		expect(analysisText(analysis())).toContain(
			"Cheapest test to confirm it: run it with the variable set",
		);
	});
});

describe("analysis in every stop reason", () => {
	const stop = (data: object, round: number, drift: string) =>
		decide({
			before: FRESH,
			after: FRESH,
			verdict: {
				...reportOf(["pending", "pending"], {
					verdict: "continue",
					next: "again c1",
					drift,
					driftNote: "x.ts",
					analysis: analysis(),
				}),
				blocking: true,
				gate: false,
				waitUntil: null,
				waitFor: null,
				question: null,
			} as never,
			data: data as never,
			round,
			maxRounds: 6,
		}).route;

	it("names the cause after a second major drift and after the last round", () => {
		expect(
			stop({ evalMajorDrift: 1, evalStalled: 0 }, 3, "major"),
		).toMatchObject({
			reason: expect.stringMatching(
				/went out of scope.*most likely cause: missing variable/,
			),
		});
		expect(stop({}, 6, "none")).toMatchObject({
			reason: expect.stringMatching(/rounds exhausted.*Cheapest test: run it/),
		});
	});
});

describe("TRIZ template", () => {
	const flat = (next: string) =>
		reportOf(["failed", "failed"], { verdict: "continue", next });

	it("is required when the stall rule forces a different approach", () => {
		expect(
			errors(
				flat(
					"Different approach required: the previous approach did not move c1. Try: inversion (c1)",
				),
			),
		).toEqual([expect.stringContaining("TRIZ template")]);
		expect(errors(flat(TRIZ))).toEqual([]);
	});

	it("needs each of the three parts and a named principle", () => {
		const noIdeal = TRIZ.replace(/Ideal final result:.*Try:/, "Try:");
		const noPrinciple = TRIZ.replace("inversion", "magic");

		expect(errors(flat(noIdeal))[0]).toContain("Contradiction:");
		expect(errors(flat(noPrinciple))[0]).toContain(
			"must name a TRIZ principle",
		);
	});

	it("is not required for a plain continue or after the pivot was already demanded", () => {
		expect(
			errors(
				reportOf(["passed", "failed"], { verdict: "continue", next: "do c2" }),
			),
		).toEqual([]);
		expect(
			errors(flat("again c1"), FRESH, {
				round: 2,
				pivoted: true,
				stalled: 1,
				maxRounds: 6,
			}),
		).toEqual([expect.stringContaining("analysis is required")]);
	});

	it("shows the reference list in the refusal", () => {
		expect(
			errors(
				flat(
					"Different approach required: the previous approach did not move c1.",
				),
			)[1] ??
				errors(
					flat(
						"Different approach required: the previous approach did not move c1.",
					),
				)[0],
		).toContain("segmentation");
	});
});

describe("contractOf stays valid", () => {
	it("is all musts", () => {
		expect(
			contractOf().criteria.every((item) => item.priority === Priority.Must),
		).toBe(true);
	});
});
