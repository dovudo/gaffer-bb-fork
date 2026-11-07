import { expect, it } from "vitest";
import { explainStop } from "./explain.js";
import { buildTimeline, lastRunRef } from "./timeline.js";

it("each attempt keeps its own origin thread from its run events", () => {
	const ev = (event: string, detail: string | null = null) => ({
		at: 0,
		event,
		detail,
	});
	const history = [
		ev("claimed"),
		ev("run", "feature plan wfr_1 thr_a"),
		ev("attempt-failed", "tests failed"),
		ev("run", "feature build wfr_2 thr_b"),
		ev("needs-human", "2 attempts failed"),
	];
	const groups = buildTimeline(history);
	expect(groups.map((g) => [g.attempt, g.threadId])).toEqual([
		[1, "thr_a"],
		[2, "thr_b"],
	]);
	expect(groups[0]?.items.map((i) => i.threadId)).toEqual([
		null,
		"thr_a",
		null,
	]);
	expect(groups[1]?.items[0]?.threadId).toBe("thr_b");
	expect(lastRunRef(history)).toEqual({ threadId: "thr_b", runId: "wfr_2" });
});

it("a legacy 3-token run detail has no thread", () => {
	const history = [
		{ at: 0, event: "claimed", detail: null },
		{ at: 0, event: "run", detail: "feature build wfr_1" },
	];
	const groups = buildTimeline(history);
	expect(groups[0]?.items[1]?.threadId).toBe(null);
	expect(groups[0]?.threadId).toBe(null);
	expect(lastRunRef(history)).toEqual({ threadId: null, runId: "wfr_1" });
	expect(lastRunRef([{ at: 0, event: "claimed", detail: null }])).toBe(null);
});

it("an agent's conflict resolution reads as an agent row that keeps its detail", () => {
	const ev = (event: string, detail: string | null = null) => ({
		at: 0,
		event,
		detail,
	});
	const [group] = buildTimeline([
		ev("merged-auto-resolve", "merged with auto-resolve: files a.js"),
		ev("resolution-diff", "-a\n+b"),
	]);
	expect(group?.items.map((i) => [i.title, i.actor, i.detail])).toEqual([
		[
			"Merge conflicts resolved by an agent",
			"agent",
			"merged with auto-resolve: files a.js",
		],
		["Resolution diff", "agent", "-a\n+b"],
	]);
});

it("revert events read in human words; the merge range stays out of the timeline", () => {
	const ev = (event: string, detail: string | null = null) => ({
		at: 0,
		event,
		detail,
	});
	const base = "a".repeat(40);
	const tip = "b".repeat(40);
	const titles = buildTimeline([
		ev("claimed"),
		ev("merged", `${tip} pushed=true`),
		ev("merge-range", `${base} ${tip}`),
		ev("revert-requested", `${base} ${tip}`),
		ev(
			"revert-conflict",
			"reverting `aaa..bbb` conflicts with later changes on origin/main in `a.ts`:\nCONFLICT a.js",
		),
		ev("revert-cancelled", "a person cancelled the revert"),
		ev("revert-requested", `${base} ${tip}`),
		ev("reverted", "c".repeat(40)),
	]).flatMap((g) => g.items.map((i) => i.title));
	expect(titles).toEqual([
		"Picked up",
		"Merged into main",
		"Revert requested",
		"Revert parked: reverting `aaa..bbb` conflicts with later changes on origin/main in `a.ts`:",
		"Revert cancelled",
		"Revert requested",
		`Reverted by ${"c".repeat(12)}`,
	]);
});

it("consecutive runs with different run ids stay separate rows", () => {
	const ev = (event: string, detail: string | null = null) => ({
		at: 0,
		event,
		detail,
	});
	const rows = (history: ReturnType<typeof ev>[]) =>
		buildTimeline(history)[0]
			?.items.filter((i) => i.title === "Build started")
			.map((i) => i.runId);
	expect(
		rows([
			ev("claimed"),
			ev("run", "feature build run_1"),
			ev("run", "feature build run_2"),
		]),
	).toEqual(["run_1", "run_2"]);
	expect(
		rows([
			ev("claimed"),
			ev("run", "feature build run_1"),
			ev("run", "feature build run_1"),
		]),
	).toEqual(["run_1"]);
});

it("a run detail with a 4th token carries its thread id", () => {
	const ev = (event: string, detail: string | null = null) => ({
		at: 0,
		event,
		detail,
	});
	const run = (detail: string) =>
		buildTimeline([ev("claimed"), ev("run", detail)])[0]?.items[1];
	expect(run("feature build run_1 thr_x")?.threadId).toBe("thr_x");
	expect(run("feature build run_1")?.threadId).toBe(null);
});

it("an old-format cycle detail renders in plain words", () => {
	const plain =
		"A waits for B, B waits for A — remove one Depends-on line or dependency relation to break the loop";
	expect(explainStop("dependency cycle: A -> B -> A")).toEqual({
		title: "The dependencies form a loop",
		body: plain,
	});
	const detail =
		'dependency cycle: BBP-30 -> BBP-31 -> BBP-30; "x" on a Depends-on line is not a task key';
	const row = buildTimeline([{ at: 0, event: "broken-deps", detail }])[0]
		?.items[0];
	expect(row?.detail).toBe(
		'BBP-30 waits for BBP-31, BBP-31 waits for BBP-30 — remove one Depends-on line or dependency relation to break the loop; "x" on a Depends-on line is not a task key',
	);
});
