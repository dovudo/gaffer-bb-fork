import { describe, expect, it } from "vitest";
import { fakeAgentPorts } from "../../test/fakes/agent-ports.js";
import { characterize, RICH_BASE } from "../../test/fakes/characterize.js";
import type { Ports } from "../effects/index.js";
import { EffectName } from "../flow/index.js";
import { CommentKind } from "../store/index.js";
import { effectsOf, KANBAN } from "./index.js";

const lookup = (ports: Ports) => effectsOf(ports, KANBAN);

// The fake store's task id differs per run; the patch is applied to RICH_BASE.
const record = (name: EffectName, setup = fakeAgentPorts()) =>
	characterize(lookup(setup.ports)[name], {
		...RICH_BASE,
		taskId: setup.task.id,
	});

describe("agent effects, recorded before the blocks refactor", () => {
	it("build", async () => {
		expect(await record(EffectName.Build)).toStrictEqual({
			data: {
				attempts: 2,
				baseSha: "old-base",
				branch: "gaffer/t1",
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
				threadId: "thread-1",
				worktreePath: "/repo/.worktrees/t1",
			},
			goto: undefined,
			group: undefined,
			limit: undefined,
			steps: [
				"settings",
				"check thread",
				"spawn",
				"attach",
				"note: dispatched to haiku-demo",
				"check finished",
			],
		});
	});

	it("rework", async () => {
		const setup = fakeAgentPorts();
		setup.store.addComment({
			taskId: setup.task.id,
			kind: CommentKind.User,
			authorName: "me",
			body: "use const",
		});

		expect(await record(EffectName.Rework, setup)).toStrictEqual({
			data: {
				aiReviewRound: null,
				attempts: 2,
				baseSha: "old-base",
				branch: "gaffer/t1",
				mergedBranch: "main",
				mergedSha: "old-merged",
				reason: "changes requested: use const",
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
			goto: "building",
			group: undefined,
			limit: undefined,
			steps: [],
		});
	});

	it("rebuild", async () => {
		expect(await record(EffectName.Rebuild)).toStrictEqual({
			data: {
				aiReviewRound: null,
				attempts: 0,
				baseSha: "old-base",
				branch: "gaffer/t1",
				mergedBranch: "main",
				mergedSha: "old-merged",
				reason: "rebuild with context: old reason",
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
			goto: "building",
			group: undefined,
			limit: undefined,
			steps: [],
		});
	});

	it("retry", async () => {
		expect(await record(EffectName.Retry)).toStrictEqual({
			data: {
				aiReviewRound: null,
				attempts: 0,
				baseSha: "old-base",
				branch: "gaffer/t1",
				mergedBranch: "main",
				mergedSha: "old-merged",
				reason: null,
				repoPath: "/repo",
				review: null,
				taskId: "t1",
				worktreePath: "/repo/.worktrees/t1",
			},
			goto: "claiming",
			group: undefined,
			limit: undefined,
			steps: ["stop threads", "remove worktree"],
		});
	});

	it("investigate", async () => {
		expect(await record(EffectName.Investigate)).toStrictEqual({
			data: undefined,
			goto: undefined,
			group: undefined,
			limit: undefined,
			steps: ["settings", "spawn", "attach", "note: dispatched to haiku-demo"],
		});
	});
});
