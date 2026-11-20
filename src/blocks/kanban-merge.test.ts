import { describe, expect, it } from "vitest";
import { characterize, RICH_BASE } from "../../test/fakes/characterize.js";
import { fakePorts } from "../../test/fakes/ports.js";
import type { Ports } from "../effects/index.js";
import { type BoardData, EffectName } from "../flow/index.js";
import { effectsOf, KANBAN } from "./index.js";

const lookup = (ports: Ports) => effectsOf(ports, KANBAN);

const record = (name: EffectName, data: BoardData) =>
	characterize(lookup(fakePorts())[name], data);

const reviewed = {
	reviewedSha: "abc1234567",
	commits: ["abc123"],
	diffStat: "",
	verify: [],
};

describe("merge, revert and manual moves, recorded before the blocks refactor", () => {
	it("merge with a review", async () => {
		const data = { ...RICH_BASE, review: reviewed };

		expect(await record(EffectName.Merge, data)).toStrictEqual({
			data: {
				attempts: 2,
				baseSha: "abc1234567",
				branch: "gaffer/t1",
				mergedBranch: "main",
				mergedSha: "abc1234567",
				reason: null,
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
			goto: "done",
			group: "main",
			limit: 1,
			steps: [
				"settings",
				"branch head",
				"rebase 1",
				"verify 1",
				"main ready 1",
				"base 1",
				"fast-forward 1",
				"main head 1",
				"note: merged abc1234 to main",
				"changed files",
				"remove worktree",
			],
		});
	});

	it("merge without a review", async () => {
		const data = { ...RICH_BASE, review: null };

		expect(await record(EffectName.Merge, data)).toStrictEqual({
			data: {
				attempts: 2,
				baseSha: "abc1234567",
				branch: "gaffer/t1",
				mergedBranch: "main",
				mergedSha: "abc1234567",
				reason: null,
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
			goto: "done",
			group: "main",
			limit: 1,
			steps: [
				"settings",
				"rebase 1",
				"verify 1",
				"main ready 1",
				"base 1",
				"fast-forward 1",
				"main head 1",
				"note: merged abc1234 to main",
				"changed files",
				"remove worktree",
			],
		});
	});

	it("merge reverify", async () => {
		expect(await record(EffectName.Merge, RICH_BASE)).toStrictEqual({
			data: undefined,
			goto: "verifying",
			group: "main",
			limit: 1,
			steps: [
				"settings",
				"branch head",
				"note: branch changed since review; verifying again",
			],
		});
	});

	it("revert", async () => {
		expect(await record(EffectName.Revert, RICH_BASE)).toStrictEqual({
			data: {
				attempts: 2,
				baseSha: "old-base",
				branch: "gaffer/t1",
				mergedBranch: null,
				mergedSha: null,
				reason: "old reason",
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
			goto: "todo",
			group: "main",
			limit: 1,
			steps: ["main ready", "revert", "note: reverted"],
		});
	});

	it("adopt", async () => {
		expect(await record(EffectName.Adopt, RICH_BASE)).toStrictEqual({
			data: undefined,
			goto: "merging",
			group: undefined,
			limit: undefined,
			steps: [],
		});
	});

	it("markMerged", async () => {
		expect(await record(EffectName.MarkMerged, RICH_BASE)).toStrictEqual({
			data: undefined,
			goto: "done",
			group: undefined,
			limit: undefined,
			steps: ["note: marked merged by hand"],
		});
	});
});
