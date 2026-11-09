import { describe, expect, it, vi } from "vitest";
import { characterize, RICH_BASE } from "../../test/fakes/characterize.js";
import { fakeGit } from "../../test/fakes/git.js";
import { fakePorts } from "../../test/fakes/ports.js";
import type { Ports } from "../effects/index.js";
import { type BoardData, EffectName } from "../flow/index.js";
import { effectsOf, KANBAN } from "./index.js";

const lookup = (ports: Ports) => effectsOf(ports, KANBAN);

const failing = () =>
	fakeGit({
		run: vi.fn(async () => ({
			ok: false,
			code: 1,
			stdout: "",
			output: "1 failed",
		})),
	});

const record = (name: EffectName, data: BoardData, ports = fakePorts()) =>
	characterize(lookup(ports)[name], data);

const reviewed = {
	reviewedSha: "abc1234567",
	commits: ["abc123"],
	diffStat: "",
	verify: [],
};

describe("claim, verify and approve, recorded before the blocks refactor", () => {
	it("claim", async () => {
		expect(await record(EffectName.Claim, RICH_BASE)).toStrictEqual({
			data: {
				aiReviewRound: null,
				attempts: 0,
				baseSha: "abc1234567",
				branch: "gaffer/abc-1",
				mergedBranch: "main",
				mergedSha: "old-merged",
				reason: null,
				repoPath: "/repo",
				review: {
					commits: ["abc123"],
					diffStat: "",
					reviewedSha: "abc123",
					verify: [],
				},
				taskId: "t1",
				worktreePath: "/wt/ABC-1",
			},
			goto: "building",
			group: undefined,
			limit: undefined,
			steps: [
				"settings",
				"resolve repo",
				"fetch base",
				"worktree",
				"note: created worktree /wt/ABC-1 on gaffer/abc-1 (base main abc1234)",
			],
		});
	});

	it("verify pass", async () => {
		const data = { ...RICH_BASE, attempts: 0 };

		expect(await record(EffectName.Verify, data)).toStrictEqual({
			data: {
				attempts: 2,
				baseSha: "old-base",
				branch: "gaffer/t1",
				mergedBranch: "main",
				mergedSha: "old-merged",
				reason: null,
				repoPath: "/repo",
				review: {
					commits: ["abc1234 work"],
					diffStat: "a | 1 +",
					reviewedSha: "abc1234567",
					verify: [
						{
							name: "tests",
							ok: true,
							output: "",
						},
					],
				},
				taskId: "t1",
				threadId: "old-thread",
				worktreePath: "/repo/.worktrees/t1",
			},
			goto: "review",
			group: undefined,
			limit: undefined,
			steps: [
				"settings",
				"commit leftovers",
				"verify tests",
				"review",
				"note: checks passed",
			],
		});
	});

	it("verify retry", async () => {
		const data = { ...RICH_BASE, attempts: 0 };
		const ports = fakePorts({ git: failing() });

		expect(await record(EffectName.Verify, data, ports)).toStrictEqual({
			data: {
				attempts: 1,
				baseSha: "old-base",
				branch: "gaffer/t1",
				mergedBranch: "main",
				mergedSha: "old-merged",
				reason: "verify failed: tests: 1 failed",
				repoPath: "/repo",
				review: {
					commits: ["abc1234 work"],
					diffStat: "a | 1 +",
					reviewedSha: "abc1234567",
					verify: [
						{
							name: "tests",
							ok: false,
							output: "1 failed",
						},
					],
				},
				taskId: "t1",
				threadId: "old-thread",
				worktreePath: "/repo/.worktrees/t1",
			},
			goto: "building",
			group: undefined,
			limit: undefined,
			steps: [
				"settings",
				"commit leftovers",
				"verify tests",
				"review",
				"note: verify failed (attempt 1/2): tests: 1 failed",
			],
		});
	});

	it("verify give-up", async () => {
		const ports = fakePorts({ git: failing() });

		expect(await record(EffectName.Verify, RICH_BASE, ports)).toStrictEqual({
			data: {
				attempts: 2,
				baseSha: "old-base",
				branch: "gaffer/t1",
				mergedBranch: "main",
				mergedSha: "old-merged",
				reason: "verify failed after 3 attempts: tests: 1 failed",
				repoPath: "/repo",
				review: {
					commits: ["abc123"],
					diffStat: "",
					reviewedSha: "abc123",
					verify: [],
				},
				taskId: "t1",
				threadId: "old-thread",
				worktreePath: "/repo/.worktrees/t1",
			},
			goto: "needs_human",
			group: undefined,
			limit: undefined,
			steps: [
				"settings",
				"commit leftovers",
				"verify tests",
				"review",
				"note: verify failed (attempt 3/2): tests: 1 failed",
			],
		});
	});

	it("approve", async () => {
		const data = { ...RICH_BASE, review: reviewed };

		expect(await record(EffectName.Approve, data)).toStrictEqual({
			data: undefined,
			goto: "merging",
			group: undefined,
			limit: undefined,
			steps: ["branch head"],
		});
	});

	it("approve reverify", async () => {
		expect(await record(EffectName.Approve, RICH_BASE)).toStrictEqual({
			data: undefined,
			goto: "verifying",
			group: undefined,
			limit: undefined,
			steps: [
				"branch head",
				"note: branch changed since review; verifying again",
			],
		});
	});
});
