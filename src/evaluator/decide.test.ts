import { describe, expect, it } from "vitest";
import { CriterionStatus } from "../contract/index.js";
import type { BoardData } from "../flow/index.js";
import { decide } from "./decide.js";
import { reportOf, withOwnerCriterion, withStatus } from "./fixtures.js";
import { verdict } from "./schema.js";
import { PIVOT_PREFIX } from "./types.js";

const { Passed, Failed, Pending } = CriterionStatus;
const base: BoardData = { taskId: "t1" };

const run = (
	before: [CriterionStatus, CriterionStatus],
	after: [CriterionStatus, CriterionStatus],
	report: Record<string, unknown>,
	data: BoardData = base,
	round = 1,
	maxRounds = 6,
) =>
	decide({
		before: withStatus(...before),
		after: withStatus(...after),
		verdict: verdict.parse(report),
		data,
		round,
		maxRounds,
	});

const more = (over: Record<string, unknown> = {}) =>
	reportOf(["passed", "failed"], {
		verdict: "continue",
		next: "make c2 pass",
		...over,
	});

describe("decide: done", () => {
	it("goes to done, and to a person only for a gate or an unconfirmed owner criterion", () => {
		expect(run([Pending, Pending], [Passed, Passed], reportOf()).route).toEqual(
			{
				to: "done",
				human: false,
			},
		);
		expect(
			run(
				[Pending, Pending],
				[Passed, Passed],
				reportOf(["passed", "passed"], { gate: true }),
			).route,
		).toEqual({ to: "done", human: true });

		const owner = decide({
			before: withOwnerCriterion(withStatus(Pending, Pending)),
			after: withOwnerCriterion(withStatus(Passed, Passed)),
			verdict: verdict.parse(reportOf()),
			data: base,
			round: 1,
			maxRounds: 6,
		});

		expect(owner.route).toEqual({ to: "done", human: true });
	});
});

describe("decide: continue", () => {
	it("sends the builder back and counts the round", () => {
		const decision = run([Pending, Pending], [Passed, Failed], more());

		expect(decision.route).toEqual({ to: "rework", next: "make c2 pass" });
		expect(decision.data).toEqual({
			evalRound: 1,
			evalProgress: [1],
			evalStalled: 0,
			evalMajorDrift: 0,
			evalPivoted: false,
		});
	});

	it("puts the revert instruction first for minor drift", () => {
		const decision = run(
			[Pending, Pending],
			[Passed, Failed],
			more({ drift: "minor", driftNote: "scratch.txt, notes/old.md" }),
		);

		expect(decision.route).toMatchObject({
			to: "rework",
			next: "Revert these unrelated changes: scratch.txt, notes/old.md. Then: make c2 pass",
		});
		expect(decision.data.evalMajorDrift).toBe(0);
	});

	it("does not count major drift as progress and sends the builder back once", () => {
		const decision = run(
			[Passed, Pending],
			[Passed, Passed],
			more({
				criteria: reportOf(["passed", "passed"]).criteria,
				drift: "major",
				driftNote: "sent a real message",
				next: "do c2",
			}),
			{ taskId: "t1", evalProgress: [1] },
			2,
		);

		expect(decision.route).toMatchObject({
			to: "rework",
			next: expect.stringMatching(
				/^Revert these out-of-scope changes and do not repeat them: sent a real message\. Then: do c2/,
			),
		});
		// 2 criteria are passed now, but the round is not credited.
		expect(decision.data).toMatchObject({
			evalProgress: [1, 1],
			evalMajorDrift: 1,
			evalStalled: 1,
		});
	});

	it("goes to a person on the second major drift in a row, listing what is open", () => {
		const decision = run(
			[Passed, Failed],
			[Passed, Failed],
			more({
				drift: "major",
				driftNote: "deleted prod data script",
				next: "x c2",
			}),
			{ taskId: "t1", evalMajorDrift: 1, evalPivoted: true, evalProgress: [1] },
			2,
		);

		expect(decision.route).toMatchObject({
			to: "human",
			reason: expect.stringContaining(
				"out of scope two rounds in a row: deleted prod data script",
			),
		});
		expect(decision.route).toMatchObject({
			reason: expect.stringContaining(
				"Not passed: c2 The report renders without errors",
			),
		});
	});

	it("a clean round between two major drifts starts the count again", () => {
		const decision = run(
			[Passed, Failed],
			[Passed, Failed],
			more({ drift: "none" }),
			{ taskId: "t1", evalMajorDrift: 1 },
		);

		expect(decision.data.evalMajorDrift).toBe(0);
	});

	it("counts a round that moved nothing, and stops after the second", () => {
		const first = run(
			[Failed, Failed],
			[Failed, Failed],
			reportOf(["failed", "failed"], {
				verdict: "continue",
				next: `${PIVOT_PREFIX} the previous approach did not move c1. Try: x (c1)`,
			}),
		);

		expect(first.route.to).toBe("rework");
		expect(first.data).toMatchObject({ evalStalled: 1, evalPivoted: true });

		const second = run(
			[Failed, Failed],
			[Failed, Failed],
			reportOf(["failed", "failed"], { verdict: "continue", next: "again c1" }),
			{
				taskId: "t1",
				evalStalled: 1,
				evalPivoted: true,
				evalProgress: [0],
				evalRound: 1,
			},
			2,
		);

		expect(second.route).toMatchObject({
			to: "human",
			reason: expect.stringMatching(
				/^Evaluator: stalled, the last two rounds moved no criterion\. Not passed: c1 .*; c2 .*\. Last instructions: again c1$/,
			),
		});
	});

	it("a round that passed one more criterion is progress, even if the same one is open", () => {
		const decision = run(
			[Failed, Failed],
			[Passed, Failed],
			more(),
			{ taskId: "t1", evalStalled: 1, evalPivoted: true },
			2,
		);

		expect(decision.data).toMatchObject({ evalStalled: 0, evalPivoted: false });
	});

	it("a round that changed which criteria are open is not flat", () => {
		const decision = run(
			[Passed, Failed],
			[Failed, Passed],
			reportOf(["failed", "passed"], { verdict: "continue", next: "fix c1" }),
			{ taskId: "t1", evalStalled: 1, evalPivoted: true },
			2,
		);

		expect(decision.route.to).toBe("rework");
		expect(decision.data.evalStalled).toBe(0);
	});

	it("ends with a person when the last round is used, listing the criteria not passed", () => {
		const decision = run(
			[Pending, Pending],
			[Passed, Failed],
			more(),
			base,
			6,
			6,
		);

		expect(decision.route).toMatchObject({
			to: "human",
			reason: expect.stringMatching(
				/^Evaluator: rounds exhausted \(6 of 6\)\. Not passed: c2 The report renders without errors$/,
			),
		});
	});

	it("stalled wins over exhausted when both hold", () => {
		const decision = run(
			[Failed, Failed],
			[Failed, Failed],
			reportOf(["failed", "failed"], { verdict: "continue", next: "c1 again" }),
			{ taskId: "t1", evalStalled: 1, evalPivoted: true },
			6,
			6,
		);

		expect(decision.route).toMatchObject({
			reason: expect.stringContaining("stalled"),
		});
	});
});

describe("decide: wait and owner", () => {
	it("wait keeps the counters and carries the time and the thing to check", () => {
		const decision = run(
			[Passed, Pending],
			[Passed, Pending],
			reportOf(["passed", "pending"], {
				verdict: "wait",
				waitUntil: "2026-03-10T15:00:00Z",
				waitFor: "the file holds ok",
			}),
			{ taskId: "t1", evalRound: 2, evalProgress: [0, 1], evalStalled: 0 },
			3,
		);

		expect(decision.route).toEqual({
			to: "wait",
			until: "2026-03-10T15:00:00Z",
			waitFor: "the file holds ok",
		});
		expect(decision.data.evalRound).toBe(2);
		expect(decision.data.evalProgress).toEqual([0, 1]);
	});

	it("owner goes to a person with the question", () => {
		const decision = run(
			[Passed, Pending],
			[Passed, Pending],
			reportOf(["passed", "pending"], {
				verdict: "owner",
				question: "Approve the wording of the report?",
			}),
		);

		expect(decision.route).toEqual({
			to: "human",
			reason: "Evaluator needs you: Approve the wording of the report?",
		});
	});
});
