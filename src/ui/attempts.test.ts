import { expect, it } from "vitest";
import { attemptMarks } from "./attempts.js";
import { buildTimeline } from "./timeline.js";

it("one attempt numbering: a failure opens the next attempt on retry, or on phase:impl in older histories", () => {
	const ev = (event: string, detail: string | null = null) => ({
		at: 0,
		event,
		detail,
	});
	const older = [
		ev("claimed"),
		ev("run", "feature build wfr_1 thr_a"),
		ev("attempt-failed", "tests failed"),
		ev("phase:impl"),
		ev("run", "feature build wfr_2 thr_a"),
		ev("investigate", "thr_i"),
	];
	const newer = [
		ev("claimed"),
		ev("run", "feature build wfr_1 thr_a"),
		ev("attempt-failed", "tests failed"),
		ev("phase:impl"),
		ev("retry", "2"),
		ev("run", "feature build wfr_2 thr_a"),
		ev("investigate", "thr_i"),
	];
	// The cap pruned phase:impl; the durable retry still opens attempt 2.
	const pruned = newer.filter((e) => e.event !== "phase:impl");
	for (const history of [older, newer, pruned]) {
		expect(
			buildTimeline(history).map((g) => [
				g.attempt,
				g.items.map((i) => i.title),
			]),
		).toEqual([
			[1, ["Picked up", "Build started", "Attempt 1 failed"]],
			[
				2,
				[
					...(history === pruned ? [] : ["Building"]),
					"Build started",
					"investigate",
				],
			],
		]);
	}
	expect(attemptMarks(newer).map((m) => m.attempt)).toEqual([
		1, 1, 1, 2, 2, 2, 2,
	]);
});

it("a rebuild opens one attempt even with the failure and retry it records after itself", () => {
	const ev = (event: string, detail: string | null = null) => ({
		at: 0,
		event,
		detail,
	});
	const history = [
		ev("claimed"),
		ev("rebuild", "conflict"),
		ev("attempt-failed", "conflict"),
		ev("phase:impl"),
		ev("retry", "2"),
		ev("run", "feature build wfr_2 thr_a"),
	];
	expect(
		attemptMarks(history).map((m) => [m.attempt, m.opens, m.rebuildFailure]),
	).toEqual([
		[1, true, false],
		[2, true, false],
		[2, false, true],
		[2, false, false],
		[2, false, false],
		[2, false, false],
	]);
});

it("a real failure after a person's rebuild stays a failure once pruning leaves the two side by side", () => {
	const ev = (event: string, detail: string | null = null) => ({
		at: 0,
		event,
		detail,
	});
	const history = [
		ev("claimed"),
		ev("run", "feature build wfr_1 thr_a"),
		ev(
			"rebuild",
			"a person picked Rebuild with context; the previous work is kept at refs/gaffer/BBP-1/attempt-1 (0123456789ab)",
		),
		ev("phase:impl"),
		ev("run", "feature build wfr_2 thr_a"),
		ev("phase:verify"),
		ev("attempt-failed", "verify failed: test"),
		ev("phase:impl"),
		ev("retry", "3"),
		ev("run", "feature build wfr_3 thr_a"),
	];
	// The events the ledger keeps when it prunes a long history (DURABLE_EVENTS in server/ledger.ts).
	const pruned = history.filter((e) =>
		["claimed", "rebuild", "attempt-failed", "retry"].includes(e.event),
	);
	expect(attemptMarks(pruned).map((m) => m.rebuildFailure)).toEqual([
		false,
		false,
		false,
		false,
	]);
});
