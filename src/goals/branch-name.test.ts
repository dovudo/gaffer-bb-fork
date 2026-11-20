import { describe, expect, it } from "vitest";
import { branchNameProblem, goalBranchName } from "./branch-name.js";

describe("goalBranchName", () => {
	it.each([
		["TRA-641: Mail context", "gaffer/tra-641-mail-context"],
		["[TRA-12] Fix the queue", "gaffer/tra-12-fix-the-queue"],
		["TRA-7", "gaffer/tra-7"],
		[
			"TRA-9 — Ünïcode & spaces, many many words here",
			"gaffer/tra-9-unicode-spaces-many-many-words",
		],
		["Почта без тикета", "gaffer/goal-tp-19"],
		["no ticket here", "gaffer/goal-tp-19"],
	])("%s → %s", (title, branch) => {
		expect(goalBranchName(title, "TP-19")).toBe(branch);
	});
});

describe("branchNameProblem", () => {
	it.each(["claude/tra-641-mail-context", "gaffer/goal-tp-1", "feature_x.y"])(
		"accepts %s",
		(name) => {
			expect(branchNameProblem(name)).toBeNull();
		},
	);

	it.each([
		"bad name",
		"a..b",
		"-x",
		"/x",
		"x/",
		"x.lock",
		"x/.hidden",
		"a//b",
		"ветка",
	])("refuses %s", (name) => {
		expect(branchNameProblem(name)).not.toBeNull();
	});
});
