import { describe, expect, it, vi } from "vitest";
import { fakeGit } from "../../test/fakes/git.js";
import { fakePorts, fakeSettings } from "../../test/fakes/ports.js";
import { Delivery } from "../settings/index.js";
import { forwardTarget, targetBlocker } from "./merge-target.js";
import type { TaskSettings } from "./types.js";

const signal = new AbortController().signal;
const goal: TaskSettings = {
	...fakeSettings,
	base: "gaffer/goal-abc-1",
	goal: {
		goalId: "g",
		goalKey: "ABC-1",
		branch: "gaffer/goal-abc-1",
		ownerSet: false,
		project: { base: "main", delivery: Delivery.Merge, remote: "origin" },
	},
};

describe("the branch a task merges into", () => {
	it("the project's base must be checked out clean, as before", async () => {
		const git = fakeGit({ branchOf: vi.fn(async () => "other") });

		expect(
			await targetBlocker(
				fakePorts({ git }),
				{ ...fakeSettings, base: "main" },
				"/repo",
				signal,
			),
		).toBe("main checkout is not on main");
	});

	it("a goal's branch that is checked out nowhere needs no checkout and moves by ref", async () => {
		const git = fakeGit();
		const ports = fakePorts({ git });

		expect(await targetBlocker(ports, goal, "/repo", signal)).toBeNull();
		await forwardTarget(ports, goal, "/repo", "gaffer/abc-2", signal);
		expect(git.advanceBranch).toHaveBeenCalledWith(
			"/repo",
			"gaffer/goal-abc-1",
			"gaffer/abc-2",
			signal,
		);
		expect(git.fastForward).not.toHaveBeenCalled();
	});

	it("a goal's branch in the main checkout merges there and must be clean", async () => {
		const git = fakeGit({
			branchOf: vi.fn(async () => "gaffer/goal-abc-1"),
			isClean: vi.fn(async () => false),
		});
		const ports = fakePorts({ git });

		expect(await targetBlocker(ports, goal, "/repo", signal)).toBe(
			"main checkout is dirty",
		);
		await forwardTarget(ports, goal, "/repo", "gaffer/abc-2", signal);
		expect(git.fastForward).toHaveBeenCalledWith(
			"/repo",
			"gaffer/abc-2",
			signal,
		);
		expect(git.advanceBranch).not.toHaveBeenCalled();
	});

	it("a goal's branch checked out in another worktree is left alone", async () => {
		const git = fakeGit({ checkedOutAt: vi.fn(async () => "/elsewhere") });

		expect(await targetBlocker(fakePorts({ git }), goal, "/repo", signal)).toBe(
			"the goal's branch gaffer/goal-abc-1 is checked out in /elsewhere",
		);
	});
});
