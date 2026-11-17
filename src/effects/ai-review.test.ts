import { describe, expect, it, vi } from "vitest";
import { fakeAgentPorts } from "../../test/fakes/agent-ports.js";
import { fakeContext } from "../../test/fakes/context.js";
import { type BoardData, StageName } from "../flow/index.js";
import { QuestionSource } from "../store/index.js";
import { aiReviewEffectWith } from "./ai-review.js";
import { reviewerName, reviewersOf } from "./ai-review-reviewers.js";
import type { Clock } from "./ai-review-wait.js";
import { aiReviewParams } from "./params.js";

type World = {
	output?: string;
	// What the reviewer thread becomes once polled; "active" never finishes.
	becomes?: string;
	pending?: number;
	files?: string[];
	spawnFails?: string;
};

const setup = (world: World = {}) => {
	const agent = fakeAgentPorts();
	const authored: { body: string; author: string | undefined }[] = [];
	let time = 0;

	agent.ports.comment = (_taskId, body, author) => {
		authored.push({ body, author });
	};
	agent.git.numstat = vi.fn(async () =>
		(world.files ?? ["src/a.js"]).map((path) => ({
			path,
			added: 1,
			deleted: 0,
		})),
	);

	if (world.spawnFails) {
		const message = world.spawnFails;

		agent.ports.agents.spawn = async () => {
			throw new Error(message);
		};
	}

	const settle = () => {
		const info = agent.infos.get("thread-1");

		if (info && world.becomes !== "active") {
			info.status = world.becomes ?? "idle";
		}

		if (world.pending) {
			agent.pendings.set("thread-1", world.pending);
		}

		agent.outputs.set(
			"thread-1",
			world.output ??
				"SUMMARY: adds cube()\nNo blocking issues.\nVERDICT: PASS",
		);
	};
	const clock: Clock = {
		now: () => time,
		sleep: async (ms) => {
			time += ms;
			settle();
		},
	};

	return { ...agent, authored, clock };
};

const dataOf = (taskId: string, extra: Partial<BoardData> = {}): BoardData => ({
	taskId,
	worktreePath: "/wt/ABC-1",
	branch: "abc-1",
	...extra,
});

const effectOf = (
	world: ReturnType<typeof setup>,
	params: Record<string, unknown> = {},
) =>
	aiReviewEffectWith(world.clock)(
		world.ports,
		aiReviewParams.parse({ pass: "review", fail: "building", ...params }),
	);

const runOnce = async (
	world: ReturnType<typeof setup>,
	params: Record<string, unknown> = {},
	extra: Partial<BoardData> = {},
) => {
	const data = dataOf(world.task.id, extra);
	const result = await effectOf(world, params).run(fakeContext(data));

	return { goto: result.goto, data: result.data?.(data) };
};

describe("aiReview", () => {
	it("a pass comments as the reviewer, goes on, attaches the thread and cleans up", async () => {
		const world = setup();
		const result = await runOnce(world);

		expect(result.goto).toBe("review");
		expect(result.data?.aiReviewRound).toBeNull();
		expect(world.authored).toEqual([
			{
				author: "Sol · AI review",
				body: "**AI review (gpt-6.1-sol), round 1/2: passed.**\n\nSummary: adds cube()\n\nNo blocking issues.",
			},
		]);
		expect(world.spawned[0]).toMatchObject({
			projectId: "bb-project-1",
			worktreePath: "/wt/ABC-1.ai-review",
			title: `AI review ${world.task.key} r1`,
			preset: {
				providerId: "codex",
				modelId: "gpt-6.1-sol",
				reasoningLevel: "high",
			},
		});
		expect(world.spawned[0]?.prompt).toContain(`task ${world.task.key}`);
		expect(world.git.addDetachedWorktree).toHaveBeenCalledWith(
			"/wt/ABC-1",
			"/wt/ABC-1.ai-review",
			"abc1234567",
			expect.anything(),
			null,
		);
		expect(world.git.removeWorktree).toHaveBeenCalledWith(
			"/wt/ABC-1",
			"/wt/ABC-1.ai-review",
			expect.anything(),
		);
		expect(world.store.listTaskThreads(world.task.id)).toEqual([
			expect.objectContaining({
				threadId: "thread-1",
				presetName: "ai-review",
			}),
		]);
	});

	it("gives the reviewer the owner's answered questions as decisions", async () => {
		const world = setup();
		const asked = world.store.addOwnerQuestion({
			taskId: world.task.id,
			question: "May the cache key ignore the locale?",
			blocking: false,
			source: QuestionSource.Builder,
		});
		world.store.addOwnerQuestion({
			taskId: world.task.id,
			question: "Still open?",
			blocking: false,
			source: QuestionSource.Builder,
		});
		world.store.answerOwnerQuestion(asked.id, "Yes, ignore it.");
		await runOnce(world);

		const prompt = world.spawned[0]?.prompt ?? "";

		expect(prompt).toContain("Owner decisions");
		expect(prompt).toContain(
			"- Q: May the cache key ignore the locale?\n  A: Yes, ignore it.",
		);
		expect(prompt).not.toContain("Still open?");
	});

	it("reads the diff through the git port only", async () => {
		const world = setup();

		await runOnce(world);

		expect(world.git.numstat).toHaveBeenCalledWith(
			"/wt/ABC-1",
			"main",
			"HEAD",
			expect.anything(),
		);
		expect(world.git.diffStat).toHaveBeenCalled();
	});

	it("a fail before the last round sends the task back with compact findings", async () => {
		const world = setup({
			output:
				"SUMMARY: cube is off by one\n- src/a.js:3 — returns n*n\nVERDICT: FAIL",
		});
		const result = await runOnce(world);

		expect(result.goto).toBe("building");
		expect(result.data?.aiReviewRound).toBe(1);
		expect(result.data?.reason).toMatch(/^AI review round 1\/2: src\/a\.js:3/);
		expect(result.data?.reason).not.toMatch(/SUMMARY/);
		expect(world.authored[0]?.body).toMatch(/round 1\/2: changes requested/);
		expect(world.authored[0]?.body).toMatch(/Summary: cube is off by one/);
	});

	it("a fail in the last round goes to a person with the reason, not on as passed", async () => {
		const world = setup({
			output: "- src/a.js:3 — still wrong\nVERDICT: FAIL",
		});
		const result = await runOnce(world, {}, { aiReviewRound: 1 });

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.reason).toMatch(
			/^AI review: blocking findings remain after 2 of 2 rounds: src\/a\.js:3/,
		);
		expect(result.data?.aiReviewRound).toBeNull();
		expect(world.authored[0]?.body).toMatch(/round 2\/2: still has blocking/);
	});

	it("maxRounds 1 hands the first fail to a person", async () => {
		const world = setup({ output: "- x\nVERDICT: FAIL" });
		const result = await runOnce(world, { maxRounds: 1 });

		expect(result.goto).toBe(StageName.NeedsHuman);
	});

	it("a documentation-only change skips the reviewer and says so", async () => {
		const world = setup({ files: ["README.md", "docs/guide.md"] });
		const result = await runOnce(world);

		expect(result.goto).toBe("review");
		expect(world.spawned).toHaveLength(0);
		expect(world.authored[0]?.body).toMatch(
			/skipped: documentation only.*\n\n.*README\.md/,
		);
	});

	it("a change that touches code is reviewed even if it also touches docs", async () => {
		const world = setup({ files: ["README.md", "src/a.js"] });

		await runOnce(world);
		expect(world.spawned).toHaveLength(1);
	});

	it("the docs-only skip can be switched off", async () => {
		const world = setup({ files: ["README.md"] });

		await runOnce(world, { skipDocsOnly: false });
		expect(world.spawned).toHaveLength(1);
	});

	it("a reviewer that cannot start parks the task with a visible reason", async () => {
		const world = setup({ spawnFails: "unknown model gpt-nope" });

		world.catalogs.set("codex", {
			available: true,
			loadError: null,
			models: ["gpt-nope"],
		});

		const result = await runOnce(world, {
			model: "gpt-nope",
			fallback: false,
		});

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.reason).toBe(
			"AI review did not run: could not start the reviewer: unknown model gpt-nope",
		);
		expect(world.authored[0]?.body).toMatch(/^\*\*AI review did not run\.\*\*/);
		expect(world.git.removeWorktree).toHaveBeenCalled();
	});

	it("onUnavailable pass goes on unchecked, with a comment", async () => {
		const world = setup({ spawnFails: "no codex" });
		const result = await runOnce(world, { onUnavailable: "pass" });

		expect(result.goto).toBe("review");
		expect(world.authored[0]?.body).toMatch(
			/AI review unavailable.*no codex.*unchecked/,
		);
	});

	it("an answer without a VERDICT line is not a pass", async () => {
		const world = setup({ output: "looks fine to me" });
		const result = await runOnce(world);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.reason).toBe(
			"AI review did not run: the reviewer gave no VERDICT line",
		);
	});

	it("an empty answer is not a pass", async () => {
		const world = setup({ output: "" });
		const result = await runOnce(world);

		expect(result.data?.reason).toBe(
			"AI review did not run: the reviewer gave no answer",
		);
	});

	it("a reviewer thread that errors is stopped and the task parked", async () => {
		const world = setup({ becomes: "error" });
		const result = await runOnce(world, { fallback: false });

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.reason).toBe(
			"AI review did not run: the reviewer thread thread-1 ended as error",
		);
		expect(world.stopped).toEqual(["thread-1"]);
	});

	it("a reviewer blocked on an approval is given up on and stopped", async () => {
		const world = setup({ becomes: "active", pending: 1 });
		const result = await runOnce(world);

		expect(result.data?.reason).toBe(
			"AI review did not run: the reviewer thread thread-1 ended as blocked",
		);
		expect(world.stopped).toEqual(["thread-1"]);
	});

	it("a reviewer that never finishes times out", async () => {
		const world = setup({ becomes: "active" });
		const result = await runOnce(world, { waitSeconds: 60 });

		expect(result.data?.reason).toBe(
			"AI review did not run: the reviewer thread thread-1 ended as timeout",
		);
	});

	it("an unreadable diff parks the task", async () => {
		const world = setup();

		world.git.revParse = vi.fn(async () => {
			throw new Error("not a git repository");
		});

		const result = await runOnce(world);

		expect(result.data?.reason).toBe(
			"AI review did not run: could not read the diff: not a git repository",
		);
		expect(world.spawned).toHaveLength(0);
	});

	it("an unconfigured project parks the task", async () => {
		const world = setup();

		world.ports.settings = () => {
			throw new Error("settings of project ABC are not set");
		};

		const result = await runOnce(world);

		expect(result.data?.reason).toBe(
			"AI review did not run: settings of project ABC are not set",
		);
	});

	it("a replayed launch reuses the reviewer thread and comments once", async () => {
		const world = setup();
		const data = dataOf(world.task.id);
		const context = fakeContext(data);
		const effect = effectOf(world);

		await effect.run(context);
		const again = await effect.run(context.rerun());

		expect(again.goto).toBe("review");
		expect(world.spawned).toHaveLength(1);
		expect(world.authored).toHaveLength(1);
	});

	it("runs the reviewer on the machine of the project's preset", async () => {
		const world = setup();
		world.store.savePreset({
			name: "haiku-demo",
			providerId: "claude",
			modelId: "haiku",
			reasoningLevel: "low",
			permissionMode: "auto",
			environmentKind: "project-default",
			machineId: "host_srv",
			instructions: "",
		});
		await runOnce(world);

		expect(world.spawned[0]?.hostId).toBe("host_srv");
		expect(world.spawned[0]?.preset.machineId).toBe("host_srv");
	});
});

describe("aiReview params", () => {
	it("defaults to the Sol reviewer, two rounds and a person on failure", () => {
		expect(aiReviewParams.parse({ pass: "a", fail: "b" })).toMatchObject({
			fallback: true,
			reasoning: "high",
			maxRounds: 2,
			onUnavailable: "human",
			skipDocsOnly: true,
		});
	});

	it("lists codex then claude by default, and only the first without the fallback", () => {
		const names = (input: Record<string, unknown>) =>
			reviewersOf(aiReviewParams.parse({ pass: "a", fail: "b", ...input })).map(
				reviewerName,
			);

		expect(names({})).toEqual([
			"codex/gpt-6.1-sol",
			"claude-code/claude-opus-5-5",
		]);
		expect(names({ fallback: false })).toEqual(["codex/gpt-6.1-sol"]);
		expect(names({ provider: "codex", model: "gpt-x" })).toEqual([
			"codex/gpt-x",
			"claude-code/claude-opus-5-5",
		]);
	});

	it("rejects a docs pattern that is not a regular expression", () => {
		expect(
			aiReviewParams.safeParse({
				pass: "a",
				fail: "b",
				docsOnlyPatterns: ["("],
			}).success,
		).toBe(false);
	});
});

describe("aiReview verdict for the approval gate (ADR 0042)", () => {
	const old = { sha: "old", verdict: "passed" as const };

	it("a pass records the reviewed commit", async () => {
		const result = await runOnce(setup());

		expect(result.data?.aiVerdict).toEqual({
			sha: "abc1234567",
			verdict: "passed",
		});
	});

	it("a docs-only skip records it as skipped, for the same commit", async () => {
		const result = await runOnce(setup({ files: ["README.md"] }));

		expect(result.data?.aiVerdict).toEqual({
			sha: "abc1234567",
			verdict: "skipped_docs",
		});
	});

	it("a fail, a parked review and an unchecked pass clear an earlier verdict", async () => {
		const failed = await runOnce(
			setup({ output: "- x\nVERDICT: FAIL" }),
			{},
			{ aiVerdict: old },
		);
		const last = await runOnce(
			setup({ output: "- x\nVERDICT: FAIL" }),
			{},
			{ aiReviewRound: 1, aiVerdict: old },
		);
		const parked = await runOnce(
			setup({ spawnFails: "down" }),
			{},
			{ aiVerdict: old },
		);
		const unchecked = await runOnce(
			setup({ spawnFails: "down" }),
			{ onUnavailable: "pass" },
			{ aiVerdict: old },
		);

		for (const result of [failed, last, parked, unchecked]) {
			expect(result.data?.aiVerdict).toBeNull();
		}
	});
});
