import { expect, it } from "vitest";
import { buildTimeline } from "./timeline.js";

it("triage-run reads as a started triage without the folder thread or run as links", () => {
	const ev = { at: 0, event: "triage-run", detail: "wfr_t thr_folder" };
	const [group] = buildTimeline([ev]);
	expect(group).toEqual({
		attempt: 0,
		threadId: null,
		items: [
			{
				at: 0,
				title: "Triage started",
				actor: "agent",
				tone: "neutral",
				detail: null,
				runId: null,
				threadId: null,
			},
		],
	});
});

it("unknown-type reads as a wait on the named label", () => {
	const ev = { at: 0, event: "unknown-type", detail: "type:nope" };
	const [group] = buildTimeline([ev]);
	expect(group?.items.map((i) => [i.title, i.tone, i.detail])).toEqual([
		["Waiting: unknown type label", "warn", "type:nope"],
	]);
});

it("retry is hidden in the timeline, where the next attempt says it, and named in the activity feed", () => {
	const ev = (event: string, detail: string | null = null) => ({
		at: 0,
		event,
		detail,
	});
	const groups = buildTimeline([
		ev("claimed"),
		ev("attempt-failed", "tests failed"),
		ev("retry", "2"),
		ev("phase:impl"),
	]);
	expect(groups.map((g) => g.attempt)).toEqual([1, 2]);
	expect(
		groups.every((g) => g.items.every((i) => i.title !== "Retrying from main")),
	).toBeTruthy();
});

it("history reads as attempts in human words, without duplicates", () => {
	const ev = (event: string, detail: string | null = null) => ({
		at: 0,
		event,
		detail,
	});
	const groups = buildTimeline([
		ev("claimed"),
		ev("phase:impl"),
		ev("run", "feature plan wfr_1"),
		ev("attempt-failed", "tests failed"),
		ev("phase:impl"),
		ev("run", "feature build wfr_2"),
		ev("phase:review"),
		ev("board-approved", "abc"),
		ev("approved", "abc (board)"),
	]);
	expect(groups.map((g) => [g.attempt, g.items.map((i) => i.title)])).toEqual([
		[1, ["Picked up", "Building", "Plan started", "Attempt 1 failed"]],
		[
			2,
			[
				"Building",
				"Build started",
				"Waiting for your review",
				"Approved by you",
			],
		],
	]);
	expect(groups[0]?.items[2]?.runId).toBe("wfr_1");
});

it("a stop after the last failed attempt stays in that attempt", () => {
	const ev = (event: string, detail: string | null = null) => ({
		at: 0,
		event,
		detail,
	});
	const groups = buildTimeline([
		ev("claimed"),
		ev("run", "feature build wfr_1"),
		ev("attempt-failed", "tests failed"),
		ev("needs-human", "3 attempts failed"),
	]);
	expect(groups.map((g) => [g.attempt, g.items.map((i) => i.title)])).toEqual([
		[
			1,
			[
				"Picked up",
				"Build started",
				"Attempt 1 failed",
				"Every attempt failed",
			],
		],
	]);
});

it("resolving conflicts stays in the attempt, a rebuild opens the next one", () => {
	const ev = (event: string, detail: string | null = null) => ({
		at: 0,
		event,
		detail,
	});
	const groups = buildTimeline([
		ev("claimed"),
		ev("phase:impl"),
		ev("needs-human", "rebasing on origin/main conflicts"),
		ev("board-resolve-requested"),
		ev("conflicts-resolving", "a.ts, b.js"),
		ev("phase:resolve"),
		ev("run", "feature resolve wfr_3"),
		ev("conflicts-resolved", "a.ts, b.ts at abc"),
		ev("phase:verify"),
		ev("needs-human", "rebasing on origin/main conflicts"),
		ev("board-rebuild-requested"),
		ev("rebuild", "a person picked Rebuild from main after a merge conflict"),
		ev(
			"attempt-failed",
			"a person picked Rebuild from main after a merge conflict",
		),
		ev("phase:impl"),
	]);
	expect(groups.map((g) => [g.attempt, g.items.map((i) => i.title)])).toEqual([
		[
			1,
			[
				"Picked up",
				"Building",
				"Merge failed: conflict with main",
				"You asked to resolve the conflicts",
				"Merging main into the branch",
				"Resolving merge conflicts",
				"Conflict resolution started",
				"Merge conflicts resolved",
				"Verify started",
				"Merge failed: conflict with main",
				"You asked to rebuild with context",
			],
		],
		[2, ["Rebuilding from main", "Building"]],
	]);
	expect(groups[0]?.items[4]?.detail).toBe("a.ts, b.js");
	expect(groups[0]?.items[6]?.runId).toBe("wfr_3");
	expect(groups[1]?.items[0]?.detail).toBe(
		"a person picked Rebuild from main after a merge conflict",
	);
});
