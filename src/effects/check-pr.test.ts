import { describe, expect, it, vi } from "vitest";
import { characterize } from "../../test/fakes/characterize.js";
import { fakeGit } from "../../test/fakes/git.js";
import { fakePorts } from "../../test/fakes/ports.js";
import type { BoardData } from "../flow/index.js";
import { checkPrEffect } from "./check-pr.js";

const ok = (stdout: string) => ({ ok: true, code: 0, stdout, output: stdout });
const prJson = (state: string) =>
	JSON.stringify({
		url: "https://github.com/a/b/pull/4",
		number: 4,
		state,
		mergeCommit: state === "MERGED" ? { oid: "abcdef1234" } : null,
		baseRefName: "main",
	});
const data: BoardData = {
	taskId: "t1",
	repoPath: "/repo",
	worktreePath: "/wt",
	branch: "gaffer/abc-1",
	prUrl: "https://github.com/a/b/pull/4",
	prNumber: 4,
};
const check = (exec: (...args: unknown[]) => unknown, extra = {}) => {
	const git = fakeGit({ exec: vi.fn(exec) as never, ...extra });
	const ports = fakePorts({ git });

	return { git, ports, effect: checkPrEffect(ports, { done: "done" }) };
};

describe("checkPr", () => {
	it("asks gh about the stored PR url, from the repository", async () => {
		const { git, effect } = check(async () => ok(prJson("OPEN")));

		await characterize(effect, data);

		expect(git.exec).toHaveBeenCalledWith(
			"gh",
			[
				"pr",
				"view",
				"https://github.com/a/b/pull/4",
				"--json",
				expect.any(String),
			],
			"/repo",
			expect.anything(),
		);
	});

	it("falls back to the branch when no url was stored", async () => {
		const { git, effect } = check(async () => ok(prJson("OPEN")));

		await characterize(effect, {
			taskId: "t1",
			repoPath: "/repo",
			branch: "b",
		});

		expect(git.exec).toHaveBeenCalledWith(
			"gh",
			expect.arrayContaining(["b"]),
			"/repo",
			expect.anything(),
		);
	});

	it("open stays, writes no comment, and refreshes the state", async () => {
		const { ports, effect } = check(async () => ok(prJson("OPEN")));
		const result = await characterize(effect, data);

		expect(result.goto).toBeUndefined();
		expect(result.data).toMatchObject({ prState: "OPEN" });
		expect(ports.comment).not.toHaveBeenCalled();
	});

	it("merged finishes with the merge commit and removes the working copy", async () => {
		const { git, effect } = check(async () => ok(prJson("MERGED")));
		const result = await characterize(effect, data);

		expect(result.goto).toBe("done");
		expect(result.data).toMatchObject({
			mergedSha: "abcdef1234",
			mergedBranch: "main",
			baseSha: null,
			prState: "MERGED",
			reason: null,
		});
		expect(git.removeWorktree).toHaveBeenCalledWith(
			"/repo",
			"/wt",
			expect.anything(),
		);
	});

	it("merged still finishes when the working copy cannot be removed, and says so", async () => {
		const { ports, effect } = check(async () => ok(prJson("MERGED")), {
			removeWorktree: async () => false,
		});
		const result = await characterize(effect, data);

		expect(result.goto).toBe("done");
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			expect.stringContaining("working copy not removed: git refused"),
		);
	});

	it("closed without a merge parks the task with the reason", async () => {
		const { effect } = check(async () => ok(prJson("CLOSED")));
		const result = await characterize(effect, data);

		expect(result.goto).toBe("needs_human");
		expect(result.data?.reason).toContain("PR #4 was closed without merging");
	});

	it("a gh failure parks the task with gh's words", async () => {
		const { effect } = check(async () => ({
			ok: false,
			code: 1,
			stdout: "",
			output: "HTTP 502: bad gateway",
		}));
		const result = await characterize(effect, data);

		expect(result.goto).toBe("needs_human");
		expect(result.data?.reason).toContain("HTTP 502: bad gateway");
	});

	it("a PR that is gone parks the task", async () => {
		const { effect } = check(async () => ({
			ok: false,
			code: 1,
			stdout: "",
			output: 'no pull requests found for branch "x"',
		}));
		const result = await characterize(effect, data);

		expect(result.goto).toBe("needs_human");
		expect(result.data?.reason).toContain("not found");
	});
});
