import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakeGit } from "../../test/fakes/git.js";
import { fakePorts } from "../../test/fakes/ports.js";
import { StageName } from "../flow/index.js";
import { verifyEffect } from "./verify.js";

const BASE_SHA = "5825888aaa";
const data = { taskId: "t1", worktreePath: "/wt/OC-5", baseSha: BASE_SHA };

// Commits ahead of each ref: none ahead of main; `own` ahead of the base the task started from.
const gitWith = (own: number) =>
	fakeGit({
		aheadCount: vi.fn(async (_cwd: string, ref: string) =>
			ref === BASE_SHA ? own : 0,
		),
	});

const run = async (git: ReturnType<typeof fakeGit>, taskData = data) => {
	const ports = fakePorts({ git });
	const result = await verifyEffect(ports, {
		pass: StageName.Review,
		retry: StageName.Building,
	}).run(fakeContext(taskData));

	return { result, ports };
};

describe("verify of a branch merged elsewhere", () => {
	it("closes the task as done when its own commits are already in main (OC-4, OC-5, OC-6)", async () => {
		const git = gitWith(3);
		const { result, ports } = await run(git);

		expect(result.goto).toBe(StageName.Done);
		expect(
			result.data?.({ taskId: "t1", reason: "verify failed: x" }).reason,
		).toBeNull();
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			"Gaffer: this task's work is already in main (merged elsewhere); closed it.",
		);
		expect(git.run).not.toHaveBeenCalled();
	});

	it("still fails a branch the agent left without commits", async () => {
		const { result } = await run(gitWith(0));

		expect(result.goto).toBe(StageName.Building);
		expect(result.data?.({ taskId: "t1" }).reason).toBe(
			"verify failed: no commits ahead of main",
		);
	});

	it("still fails when the task does not know the base it started from", async () => {
		const { result } = await run(gitWith(3), {
			taskId: "t1",
			worktreePath: "/wt/OC-5",
			baseSha: "",
		});

		expect(result.goto).toBe(StageName.Building);
	});
});
