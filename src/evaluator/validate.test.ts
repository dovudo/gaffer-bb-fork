import { describe, expect, it } from "vitest";
import { CriterionStatus } from "../contract/index.js";
import { NOW, reportOf, withOwnerCriterion, withStatus } from "./fixtures.js";
import { judge } from "./validate.js";

const FRESH = withStatus(CriterionStatus.Pending, CriterionStatus.Pending);
const start = { round: 1, pivoted: false };
const problems = (
	report: unknown,
	contract = FRESH,
	context = start,
): string[] => {
	const judged = judge(contract, report, context, NOW);

	return judged.ok ? [] : judged.errors;
};

describe("judge: done", () => {
	it("accepts done when every criterion is passed", () => {
		expect(judge(FRESH, reportOf(), start, NOW)).toMatchObject({ ok: true });
	});

	it("refuses done while a criterion is failed or pending, naming it", () => {
		expect(problems(reportOf(["passed", "failed"]))).toEqual([
			expect.stringContaining("done is refused: c2 is failed"),
		]);
		expect(problems(reportOf(["pending", "passed"]))).toEqual([
			expect.stringContaining("done is refused: c1 is pending"),
		]);
	});

	it("lets an owner criterion stay pending but not fail", () => {
		const contract = withOwnerCriterion(FRESH);
		const report = reportOf(["passed", "passed"]);
		const ids = [
			...report.criteria,
			{ id: "c3", status: "pending", evidence: null },
		];

		expect(
			judge(contract, { ...report, criteria: ids }, start, NOW),
		).toMatchObject({ ok: true });
		expect(
			problems(
				{
					...report,
					criteria: [
						...report.criteria,
						{ id: "c3", status: "failed", evidence: "no" },
					],
				},
				contract,
			),
		).toEqual([expect.stringContaining("c3 is failed")]);
	});

	it("requires every criterion to be judged", () => {
		const partial = reportOf();

		expect(
			problems({ ...partial, criteria: partial.criteria.slice(0, 1) }),
		).toContain("c2: not judged: judge every criterion");
	});

	it("takes passed without evidence and unknown ids from the contract's own rules", () => {
		expect(
			problems(
				reportOf(["passed", "passed"], {
					criteria: [
						{ id: "c1", status: "passed", evidence: "  " },
						{ id: "c2", status: "passed", evidence: "ok" },
					],
				}),
			),
		).toEqual([expect.stringContaining("c1: passed needs evidence")]);
		expect(
			problems(
				reportOf(["passed", "passed"], {
					criteria: [
						{ id: "c1", status: "passed", evidence: "a" },
						{ id: "c2", status: "passed", evidence: "b" },
						{ id: "c9", status: "passed", evidence: "c" },
					],
				}),
			),
		).toEqual([expect.stringContaining("c9: there is no such criterion")]);
	});
});

describe("judge: continue", () => {
	const again = (next: unknown, over: Record<string, unknown> = {}) =>
		reportOf(["passed", "failed"], { verdict: "continue", next, ...over });

	it("needs next that names a criterion still to do", () => {
		expect(problems(again(null))).toEqual([
			expect.stringContaining("continue needs next"),
		]);
		expect(problems(again("fix the thing"))).toEqual([
			expect.stringContaining("next must name the id of a criterion"),
		]);
		expect(problems(again("fix c1 only"))).toEqual([
			expect.stringContaining("(c2)"),
		]);
		expect(problems(again("make c2 render"))).toEqual([]);
	});

	it("does not take c2 for c20 or a part of a word", () => {
		expect(problems(again("fix c20 and abc2d"))).not.toEqual([]);
		expect(problems(again("fix (c2), then stop"))).toEqual([]);
	});

	it("demands a different approach once, in the round that moved nothing", () => {
		const flat = reportOf(["failed", "failed"], {
			verdict: "continue",
			next: "try again on c1",
		});

		expect(problems(flat)).toEqual([
			expect.stringContaining(
				'next must start with "Different approach required:',
			),
			expect.stringContaining("TRIZ template"),
		]);
		expect(
			problems({
				...flat,
				next: "Different approach required: the previous approach did not move c1. Contradiction: more retries hide the failure but slow every run. Ideal final result: the failure shows itself without extra retries. Try: inversion, make the job report its own failure (c1)",
			}),
		).toEqual([]);
		// Once it was demanded, a second flat round needs no repeat: the loop stops it.
		expect(problems(flat, FRESH, { round: 2, pivoted: true })).toEqual([]);
	});

	it("does not demand it in a round that moved a criterion", () => {
		expect(problems(again("do c2"))).toEqual([]);
	});

	it("takes a wrong criterion id for an open one only when all are passed", () => {
		expect(
			problems(
				reportOf(["passed", "passed"], {
					verdict: "continue",
					next: "revert the stray file, then recheck c1",
					drift: "minor",
					driftNote: "scratch.txt",
				}),
			),
		).toEqual([]);
	});
});

describe("judge: wait", () => {
	const waiting = (over: Record<string, unknown>) =>
		reportOf(["passed", "pending"], {
			verdict: "wait",
			waitFor: "the file holds ok",
			...over,
		});

	it("accepts a time within 24 hours", () => {
		expect(problems(waiting({ waitUntil: "2026-03-10T15:00:00Z" }))).toEqual(
			[],
		);
		expect(problems(waiting({ waitUntil: "2026-03-11T12:00:00Z" }))).toEqual(
			[],
		);
	});

	it("refuses a wait without waitUntil or without waitFor", () => {
		expect(problems(waiting({ waitUntil: null }))).toEqual([
			expect.stringContaining("wait needs waitUntil"),
		]);
		expect(
			problems(waiting({ waitUntil: "2026-03-10T15:00:00Z", waitFor: null })),
		).toEqual([expect.stringContaining("wait needs waitFor")]);
	});

	it("refuses a time more than 24 hours ahead", () => {
		expect(problems(waiting({ waitUntil: "2026-03-11T12:00:01Z" }))).toEqual([
			expect.stringContaining("more than 24 hours ahead"),
		]);
	});

	it("refuses a time in the past or now", () => {
		expect(problems(waiting({ waitUntil: "2026-03-10T11:59:00Z" }))).toEqual([
			expect.stringContaining("in the past"),
		]);
		expect(problems(waiting({ waitUntil: "2026-03-10T12:00:00Z" }))).toEqual([
			expect.stringContaining("in the past"),
		]);
	});

	it("refuses text that is not a time with a zone", () => {
		expect(problems(waiting({ waitUntil: "tomorrow" }))).toEqual([
			expect.stringContaining("not an ISO 8601 time with a zone"),
		]);
		expect(problems(waiting({ waitUntil: "2026-03-10T15:00:00" }))).toEqual([
			expect.stringContaining("not an ISO 8601 time with a zone"),
		]);
	});
});

describe("judge: owner and drift", () => {
	it("owner needs a question", () => {
		expect(
			problems(reportOf(["passed", "pending"], { verdict: "owner" })),
		).toEqual([expect.stringContaining("owner needs question")]);
		expect(
			problems(
				reportOf(["passed", "pending"], {
					verdict: "owner",
					question: "Approve the wording?",
				}),
			),
		).toEqual([]);
	});

	it("owner may give 2 or 3 options and a recommendation that names one (ADR 0068)", () => {
		const owner = (extra: Record<string, unknown>) =>
			problems(
				reportOf(["passed", "pending"], {
					verdict: "owner",
					question: "Какой регион?",
					...extra,
				}),
			);
		const two = [
			{ label: "eu", consequence: "ближе" },
			{ label: "us", consequence: "дешевле" },
		];

		expect(
			owner({ options: two, recommended: 1, context: "c", why: "w" }),
		).toEqual([]);
		expect(owner({ options: two.slice(0, 1) })).toEqual([
			expect.stringContaining("give 2 or 3 options"),
		]);
		expect(owner({ options: two, recommended: 3 })).toEqual([
			expect.stringContaining("must name one of the 2 options"),
		]);
	});

	it("needs a note for every drift and refuses done and wait with drift", () => {
		expect(
			problems(reportOf(["passed", "passed"], { drift: "minor" })),
		).toEqual(
			expect.arrayContaining([
				expect.stringContaining("driftNote is required"),
				expect.stringContaining("drift is minor: the verdict must be continue"),
			]),
		);
		expect(
			problems(
				reportOf(["passed", "pending"], {
					verdict: "wait",
					drift: "major",
					driftNote: "touched the send gate",
					waitUntil: "2026-03-10T15:00:00Z",
					waitFor: "x",
				}),
			),
		).toEqual([expect.stringContaining("drift is major")]);
	});

	it("reports all problems at once", () => {
		const all = problems({
			...reportOf(),
			criteria: [{ id: "c9", status: "failed", evidence: "x" }],
		});

		expect(all).toEqual([
			expect.stringContaining("c9: there is no such criterion"),
		]);
		expect(problems({ verdict: "done" })).toEqual(
			expect.arrayContaining([
				expect.stringContaining("criteria"),
				expect.stringContaining("drift"),
			]),
		);
		expect(
			problems(
				reportOf(["failed", "failed"], { verdict: "continue", drift: "minor" }),
			),
		).toEqual(
			expect.arrayContaining([
				expect.stringContaining("driftNote is required"),
				expect.stringContaining("continue needs next"),
			]),
		);
	});
});
