import { expect, it } from "vitest";
import { Column } from "../board/ui.js";
import { isNotFound, nowHint, parseTaskKey } from "./task-card.js";

it("nowHint covers every column", () => {
	const expected: Record<Column, string> = {
		[Column.Backlog]: "",
		[Column.Todo]: "Queued",
		[Column.Claiming]: "Preparing the worktree",
		[Column.Building]: "Implementing",
		[Column.Verifying]: "Running verification",
		[Column.Review]: "Waiting for review",
		[Column.Merging]: "Merging",
		[Column.NeedsHuman]: "Needs you",
		[Column.Done]: "",
		[Column.Canceled]: "",
	};
	for (const column of Object.values(Column)) {
		expect(nowHint({ column })).toBe(expected[column]);
	}
});

it("nowHint gives a custom stage (no kanban column) no hint", () => {
	expect(nowHint({ column: undefined, phase: "impl", attempt: 3 })).toBe("");
	expect(nowHint({ column: undefined, stopping: true })).toBe("Stopping…");
});

it("nowHint names the blockers of a blocked todo task", () => {
	expect(nowHint({ column: Column.Todo, blockedBy: ["BBP-1", "BBP-2"] })).toBe(
		"waiting on: BBP-1, BBP-2",
	);
	expect(nowHint({ column: Column.Todo, blockedBy: [] })).toBe("Queued");
});

it("nowHint names what a backlog task waits for, and nothing when it waits for nothing", () => {
	expect(nowHint({ column: Column.Backlog, blockedBy: ["BBP-3"] })).toBe(
		"waiting on: BBP-3",
	);
	expect(nowHint({ column: Column.Backlog, blockedBy: [] })).toBe("");
});

it("nowHint follows the phase in the merging column", () => {
	expect(nowHint({ column: Column.Merging, phase: "merge" })).toBe("Merging");
	expect(nowHint({ column: Column.Merging, phase: "resolve" })).toBe(
		"Resolving conflicts",
	);
	expect(nowHint({ column: Column.Building, phase: "impl" })).toBe(
		"Implementing",
	);
	expect(nowHint({ column: Column.Verifying, phase: "verify" })).toBe(
		"Running verification",
	);
	expect(nowHint({ column: Column.Review, phase: "review" })).toBe(
		"Waiting for review",
	);
});

it("nowHint shows the attempt only after the first", () => {
	expect(nowHint({ column: Column.Building, attempt: 1 })).toBe("Implementing");
	expect(nowHint({ column: Column.Building, attempt: 0 })).toBe("Implementing");
	expect(nowHint({ column: Column.Building, attempt: null })).toBe(
		"Implementing",
	);
	expect(nowHint({ column: Column.Building, attempt: 3 })).toBe(
		"Implementing · attempt 3",
	);
	expect(nowHint({ column: Column.Verifying, attempt: 3 })).toBe(
		"Running verification",
	);
});

it("stopping overrides every column", () => {
	for (const column of Object.values(Column)) {
		expect(nowHint({ column, stopping: true })).toBe("Stopping…");
	}
	expect(nowHint({ column: Column.Building, stopping: false })).toBe(
		"Implementing",
	);
});

it("parseTaskKey accepts and trims valid keys", () => {
	expect(parseTaskKey("BBP-39")).toBe("BBP-39");
	expect(parseTaskKey("  BBP-39 \n")).toBe("BBP-39");
	expect(parseTaskKey("ab2-1")).toBe("ab2-1");
});

it("parseTaskKey rejects empty, malformed, injection-like and too-long keys", () => {
	for (const raw of [
		"",
		"   ",
		"BBP",
		"BBP-",
		"-39",
		"1BBP-3",
		"BBP-3x",
		"BBP 39",
		"BBP-39\nBBP-40",
		'"/>BBP-1',
		'BBP-1"}::x',
		"<b>-1",
		"../BBP-1",
	]) {
		expect(parseTaskKey(raw)).toBe(null);
	}
	expect(parseTaskKey(`A-${"1".repeat(198)}`)).toBe(`A-${"1".repeat(198)}`);
	expect(parseTaskKey(`A-${"1".repeat(199)}`)).toBe(null);
	expect(parseTaskKey(undefined)).toBe(null);
	expect(parseTaskKey(42)).toBe(null);
});

it("isNotFound matches only the no-task error", () => {
	expect(isNotFound(new Error("no task BBP-1"))).toBe(true);
	expect(isNotFound("no task BBP-1")).toBe(true);
	expect(isNotFound(new Error("failed: no task BBP-1"))).toBe(false);
	expect(isNotFound(new Error("timeout"))).toBe(false);
	expect(isNotFound(null)).toBe(false);
	expect(isNotFound(undefined)).toBe(false);
});

it("isNotFound matches the contract's task-not-found error", () => {
	expect(isNotFound(new Error("task BBP-1 not found"))).toBe(true);
	expect(isNotFound("task BBP-1 not found")).toBe(true);
	expect(isNotFound(new Error("task not found: x y"))).toBe(false);
});
