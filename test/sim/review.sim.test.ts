import { afterEach, describe, expect, it } from "vitest";
import { tokenFields, tokenUsageOf } from "../../src/board/token-fields.js";
import { aiReviewEffectWith } from "../../src/effects/ai-review.js";
import { aiReviewParams } from "../../src/effects/params.js";
import { applyChecks, resumeWithLimit } from "../../src/engine/index.js";
import { StageName } from "../../src/flow/index.js";
import { KANBAN_SPEC } from "../../src/spec/index.js";
import { type Preset, REFERENCE_PRESET } from "../../src/store/index.js";
import { recordTokens } from "../../src/usage/index.js";
import { fakeContext } from "../fakes/context.js";
import {
	createWorld,
	reviewClock,
	type Script,
	simSpec,
	type World,
} from "./review-world.js";

let current: World | undefined;

afterEach(() => current?.reset());

const world = async (options: Parameters<typeof createWorld>[0] = {}) => {
	current = await createWorld(options);

	return current;
};

// Starts the build stage's effect: the builder thread, as the board does on entering building.
const startBuild = async (w: World) => {
	w.core.effectName = "build";
	await w.settle();

	return w.core.data.threadId ?? "";
};

const review = async (
	w: World,
	scripts: Script[] = [{}],
	params: Record<string, unknown> = {},
) => {
	const clock = reviewClock(w, scripts);
	const effect = aiReviewEffectWith(clock)(
		w.effectPorts,
		aiReviewParams.parse({ pass: "review", fail: "building", ...params }),
	);
	const context = fakeContext(w.core.data);
	const result = await effect.run({
		...context,
		task: { ...context.task, stageName: "ai_review" },
	});

	return { result, data: result.data?.(w.core.data), context };
};

const reviewComments = (w: World) =>
	w.comments.filter((comment) => comment.author === "Sol · AI review");

const SUBSTITUTE =
	/^Reviewed by the fallback reviewer claude-opus-5-5: the primary is unavailable - /;

describe("fallback reviewer", () => {
	it("Codex available: it reviews, no substitution is announced", async () => {
		const w = await world();
		await startBuild(w);
		const { result } = await review(w);

		expect(result.goto).toBe("review");
		expect(w.spawned.at(-1)?.preset).toMatchObject({
			providerId: "codex",
			modelId: "gpt-6.1-sol",
		});
		expect(reviewComments(w)[0]?.body).toMatch(/AI review \(gpt-6.1-sol\)/);
		expect(reviewComments(w)[0]?.body).not.toMatch(SUBSTITUTE);
	});

	it("Codex not in the catalog: Claude reviews in a fresh thread, the comment says so (pass)", async () => {
		const w = await world();
		await startBuild(w);
		w.catalogs.set("codex", {
			available: true,
			loadError: null,
			models: ["gpt-5"],
		});
		const { result } = await review(w);

		expect(result.goto).toBe("review");
		expect(w.spawned).toHaveLength(2);
		expect(w.spawned[1]?.preset).toMatchObject({
			providerId: "claude-code",
			modelId: "claude-opus-5-5",
		});
		// A fresh thread: the reviewer prompt is not the builder's seed prompt.
		expect(w.spawned[1]?.prompt).not.toBe(w.spawned[0]?.prompt);
		expect(w.spawned[1]?.worktreePath).toBe("/wt/ABC-1.ai-review");

		const body = reviewComments(w)[0]?.body ?? "";

		expect(body).toMatch(SUBSTITUTE);
		expect(body).toContain("codex/gpt-6.1-sol: model not offered");
		expect(body).toContain("passed");
	});

	it("Codex not in the catalog: Claude's FAIL goes back to the builder (fail)", async () => {
		const w = await world();
		await startBuild(w);
		w.catalogs.set("codex", { available: false, loadError: null, models: [] });
		const { result, data } = await review(w, [
			{ output: "SUMMARY: bug\n- missing check\nVERDICT: FAIL" },
		]);

		expect(result.goto).toBe("building");
		expect(data?.aiReviewRound).toBe(1);
		expect(reviewComments(w)[0]?.body).toMatch(SUBSTITUTE);
		expect(reviewComments(w)[0]?.body).toContain("changes requested");
	});

	it("Codex fails to start (auth): Claude takes over, the failed attempt is named", async () => {
		const w = await world();
		await startBuild(w);
		const spawn = w.threads.spawn;
		w.threads.spawn = async (input) => {
			if (input.preset.providerId === "codex") {
				throw new Error("auth_required");
			}

			return spawn(input);
		};
		const { result } = await review(w);

		expect(result.goto).toBe("review");
		expect(reviewComments(w)[0]?.body).toContain(
			"codex/gpt-6.1-sol: failed to start (auth_required)",
		);
		expect(reviewComments(w)[0]?.body).toMatch(SUBSTITUTE);
	});

	it("Codex thread ends as error: Claude takes over and the broken thread is stopped", async () => {
		const w = await world();
		await startBuild(w);
		const { result } = await review(w, [
			{ becomes: "error" },
			{ output: "SUMMARY: ok\nVERDICT: PASS" },
		]);

		expect(result.goto).toBe("review");
		expect(w.stopped).toContain("thread-2");
		expect(reviewComments(w)[0]?.body).toContain("the thread ended as error");
	});

	it("both unavailable: needs_human with the reasons", async () => {
		const w = await world();
		await startBuild(w);
		w.catalogs.set("codex", { available: false, loadError: null, models: [] });
		w.catalogs.set("claude-code", {
			available: true,
			loadError: "auth_required",
			models: [],
		});
		const { result, data } = await review(w);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(data?.reason).toContain("no reviewer is available");
		expect(data?.reason).toContain("codex/gpt-6.1-sol: provider not available");
		expect(data?.reason).toContain(
			"claude-code/claude-opus-5-5: auth_required",
		);
		expect(w.spawned).toHaveLength(1);
	});

	it("fallback disabled: only the first reviewer is tried, then needs_human", async () => {
		const w = await world();
		await startBuild(w);
		w.catalogs.set("codex", { available: false, loadError: null, models: [] });
		const { result, data } = await review(w, [{}], { fallback: false });

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(data?.reason).toBe(
			"AI review did not run: codex/gpt-6.1-sol: provider not available",
		);
		// Only the builder thread was ever started.
		expect(w.spawned).toHaveLength(1);
	});

	it("the fallback is the builder's own model: it is skipped with a note", async () => {
		const w = await world({ spec: simSpec("opus-plan") });
		await startBuild(w);
		w.catalogs.set("codex", { available: false, loadError: null, models: [] });
		const { result, data } = await review(w);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(data?.reason).toContain(
			"claude-code/claude-opus-5-5: same as the builder model, skipped",
		);
		expect(w.spawned).toHaveLength(1);
	});

	it("a replay of the review does not start a second reviewer or repeat the comment", async () => {
		const w = await world();
		await startBuild(w);
		w.catalogs.set("codex", { available: false, loadError: null, models: [] });
		const clock = reviewClock(w, [{}]);
		const effect = aiReviewEffectWith(clock)(
			w.effectPorts,
			aiReviewParams.parse({ pass: "review", fail: "building" }),
		);
		const context = fakeContext(w.core.data);
		const first = await effect.run(context);
		const second = await effect.run(context.rerun());

		expect(second.goto).toBe(first.goto);
		expect(w.spawned).toHaveLength(2);
		expect(reviewComments(w)).toHaveLength(1);
	});
});

describe("stage presets", () => {
	it("the build stage runs on its own preset, not the project's", async () => {
		const w = await world();
		await startBuild(w);

		expect(w.spawned[0]?.preset).toMatchObject({
			name: "sonnet-build",
			modelId: "claude-sonnet-5-5",
		});
	});

	it("the investigate stage runs on its own preset", async () => {
		const w = await world();

		w.core.effectName = "investigate";
		w.core.stageName = "needs_human";
		await w.settle();

		expect(w.spawned[0]?.preset.name).toBe("opus-plan");
	});

	it("without a stage preset the project's preset is used", async () => {
		const w = await world({ spec: KANBAN_SPEC });

		await startBuild(w);

		expect(w.spawned[0]?.preset.name).toBe("haiku-demo");
	});

	it("the task's own preset wins over the build stage's preset (ADR 0092)", async () => {
		const w = await world();

		w.db
			.prepare("UPDATE tasks SET preset_override = ? WHERE id = ?")
			.run("opus-plan", w.task.id);
		await startBuild(w);

		expect(w.spawned[0]?.preset.name).toBe("opus-plan");
		expect(w.store.listTaskThreads(w.task.id)[0]?.presetName).toBe("opus-plan");
	});

	it("the task's own preset runs investigate without the project's investigate model", async () => {
		const w = await world();

		w.db
			.prepare("UPDATE tasks SET preset_override = ? WHERE id = ?")
			.run("sonnet-build", w.task.id);
		w.core.effectName = "investigate";
		w.core.stageName = "needs_human";
		await w.settle();

		expect(w.spawned[0]?.preset.name).toBe("sonnet-build");
		expect(w.spawned[0]).not.toHaveProperty("model");
	});

	it("an unknown preset is refused when the flow is validated", async () => {
		const w = await world();
		const spec = simSpec();
		const build = spec.effects.build;

		if (build) {
			build.params = { ...build.params, preset: "ghost" };
		}

		const checked = applyChecks(w.engine, w.project.id, spec);

		expect(checked).toEqual({
			issues: [expect.stringContaining('preset "ghost" not found')],
		});
		expect(applyChecks(w.engine, w.project.id, simSpec())).toHaveProperty(
			"spec",
		);
	});
});

describe("token accounting", () => {
	it("adds up over build and review rounds; a thread's running total replaces, never adds", async () => {
		const w = await world();
		const builder = await startBuild(w);

		await w.turn(builder, 400);
		expect(w.sync().effect).toBe("built");

		await w.settle();
		await review(w, [{ output: "SUMMARY: x\n- bug\nVERDICT: FAIL" }]);
		w.catalogs.set("codex", {
			available: true,
			loadError: null,
			models: ["gpt-6.1-sol"],
		});

		// The reviewer thread was thread-2; bb reports its total as it ends.
		w.tokenTotals.set("thread-2", 300);
		await w.turn("thread-2", 300);
		// The builder is steered for round 2: the same thread, a larger running total.
		await w.turn(builder, 900);

		expect(w.store.getThread(builder)?.tokens).toBe(900);
		expect(w.store.getThread("thread-2")?.tokens).toBe(300);
		expect(tokenFields(w.boardPorts, w.task, w.core).tokens).toBe(1200);
		expect(tokenUsageOf(w.boardPorts, w.task, w.core).threads).toEqual([
			expect.objectContaining({ threadId: builder, tokens: 900 }),
			expect.objectContaining({ threadId: "thread-2", tokens: 300 }),
		]);
	});

	it("the same report twice, a replayed event or a late lower total changes nothing", async () => {
		const w = await world();
		const builder = await startBuild(w);

		w.tokenTotals.set(builder, 500);

		const deps = { agents: w.threads, store: w.store };

		expect(await recordTokens(deps, builder)).toBe(true);
		expect(await recordTokens(deps, builder)).toBe(false);
		w.tokenTotals.set(builder, 450);
		expect(await recordTokens(deps, builder)).toBe(false);
		await w.turn(builder, 500);
		await w.turn(builder, 500);

		expect(w.store.getThread(builder)?.tokens).toBe(500);
		expect(tokenFields(w.boardPorts, w.task, w.core).tokens).toBe(500);
	});

	it("a reference thread is not counted and does not trip the budget", async () => {
		const w = await world({ budget: 100 });

		w.store.attachThread({
			taskId: w.task.id,
			threadId: "old-session",
			presetName: REFERENCE_PRESET,
			title: "imported",
		});
		w.tokenTotals.set("old-session", 5000);
		await w.turn("old-session", 5000);

		expect(w.store.getThread("old-session")?.tokens).toBeNull();
		expect(tokenFields(w.boardPorts, w.task, w.core).tokens).toBeNull();
		expect(w.sync().effect).toBeNull();
	});

	it("a replay of the review effect records the reviewer's tokens once", async () => {
		const w = await world();
		await startBuild(w);
		const clock = reviewClock(w, [{}]);
		const effect = aiReviewEffectWith(clock)(
			w.effectPorts,
			aiReviewParams.parse({ pass: "review", fail: "building" }),
		);
		const context = fakeContext(w.core.data);

		w.tokenTotals.set("thread-2", 250);
		await effect.run(context);
		w.tokenTotals.set("thread-2", 9999);
		await effect.run(context.rerun());

		expect(w.store.getThread("thread-2")?.tokens).toBe(250);
	});
});

describe("token budget", () => {
	it("over budget in the middle of a build: threads stopped, task parked, stage remembered", async () => {
		const w = await world({ budget: 1000 });
		const builder = await startBuild(w);

		// A second thread of the task is still running when the builder's turn ends.
		w.threads.spawn({
			projectId: "p",
			preset: { ...(w.store.getPreset("opus-plan") as Preset) },
			title: "investigate",
			prompt: "x",
			worktreePath: "/wt/ABC-1",
			hostId: "h",
		});
		w.store.attachThread({
			taskId: w.task.id,
			threadId: "thread-2",
			presetName: "opus-plan",
			title: "investigate",
			liveStatus: "working" as never,
		});

		await w.turn(builder, 1200);

		// Not "built": the engine was asked to stop the task.
		expect(w.sync().effect).toBe("overBudget");

		const ran = await w.settle();

		expect(ran?.goto).toBe(StageName.NeedsHuman);
		expect(w.sync().stage).toBe(StageName.NeedsHuman);
		expect(w.core.data.reason).toBe("Token budget exceeded: 1200 of 1000");
		expect(w.core.data.budgetStage).toBe("building");
		expect(w.stopped).toContain("thread-2");
		expect(
			w.comments.filter((c) => c.body.includes("Token budget exceeded")),
		).toHaveLength(1);
	});

	it("fires once: a second idle event of the stopped thread does nothing more", async () => {
		const w = await world({ budget: 1000 });
		const builder = await startBuild(w);

		await w.turn(builder, 1200);
		await w.settle();
		const counter = w.core.counter;

		await w.turn(builder, 1200);
		await w.turn(builder, 1300, "failed");

		expect(w.core.counter).toBe(counter);
		expect(w.sync()).toEqual({ stage: StageName.NeedsHuman, effect: null });
		expect(
			w.comments.filter((c) => c.body.includes("Token budget exceeded")),
		).toHaveLength(1);
	});

	it("continue with a new limit returns the task to its stage; a limit not above the use is refused", async () => {
		const w = await world({ budget: 1000 });
		const builder = await startBuild(w);

		await w.turn(builder, 1200);
		await w.settle();

		const tooLow = await resumeWithLimit(w.engine, w.task.id, 1200);

		expect(tooLow).toEqual({
			ok: false,
			reason: expect.stringContaining("above the 1200 tokens"),
		});
		expect(w.sync().stage).toBe(StageName.NeedsHuman);

		expect(await resumeWithLimit(w.engine, w.task.id, 5000)).toEqual({
			ok: true,
		});
		expect(w.core.data.tokenLimit).toBe(5000);

		const resumed = await w.settle();

		expect(resumed?.goto).toBe("building");
		expect(w.sync().stage).toBe("building");
		expect(w.core.data.budgetStage).toBeNull();
		expect(w.core.data.reason).toBeNull();
		// The stage's own effect starts again: the build steers the live builder thread.
		expect(w.sync().effect).toBe("build");

		await w.settle();

		expect(w.sent.some((sent) => sent.threadId === builder)).toBe(true);
		expect(tokenFields(w.boardPorts, w.task, w.core).tokenLimit).toBe(5000);

		// The agent works on within the new limit: the turn completes the stage again.
		await w.turn(builder, 2500);

		expect(w.sync().effect).toBe("built");

		// And a second excess is a new stop, once more.
		await w.settle();
		await w.settle();
	});

	it("a second 'continue' is refused: the task is no longer stopped by the budget", async () => {
		const w = await world({ budget: 1000 });
		const builder = await startBuild(w);

		await w.turn(builder, 1200);
		await w.settle();
		await resumeWithLimit(w.engine, w.task.id, 5000);
		await w.settle();

		const again = await resumeWithLimit(w.engine, w.task.id, 9000);

		expect(again).toEqual({
			ok: false,
			reason: expect.stringContaining("not stopped by its token budget"),
		});
		expect(w.core.data.tokenLimit).toBe(5000);
	});

	it("no budget set: any amount of tokens changes nothing", async () => {
		const w = await world();
		const builder = await startBuild(w);

		await w.turn(builder, 50_000_000);

		expect(w.sync().effect).toBe("built");
		expect(w.core.data.budgetStage).toBeUndefined();
		expect(w.comments.some((c) => c.body.includes("budget"))).toBe(false);
	});

	it("an idle event while an effect runs is dropped and does not trip the budget", async () => {
		const w = await world({ budget: 1000 });
		const builder = await startBuild(w);

		w.core.effectName = "build";
		await w.turn(builder, 1200);

		expect(w.sync().effect).toBe("build");
		// The tokens are kept; the stop comes with the next turn's event, or the effect's own check.
		expect(w.store.getThread(builder)?.tokens).toBe(1200);
	});

	it("a build that finished before the idle event was seen is checked by the build effect itself", async () => {
		const w = await world({ budget: 1000 });

		// The agent is done (and over budget) by the time the build effect looks.
		w.threads.spawn = (
			(spawn) => async (input: Parameters<typeof spawn>[0]) => {
				const id = await spawn(input);

				w.tokenTotals.set(id, 1500);

				const info = w.infos.get(id);

				if (info) {
					info.status = "idle";
				}

				return id;
			}
		)(w.threads.spawn);
		w.core.effectName = "build";
		const ran = await w.settle();

		expect(ran?.goto).toBe(StageName.NeedsHuman);
		expect(w.core.data.budgetStage).toBe("building");
		expect(w.core.data.threadId).toBe("thread-1");
		expect(w.core.data.reason).toBe("Token budget exceeded: 1500 of 1000");
	});

	it("the reviewer's turn can use up the budget: its verdict is kept as a comment, the task is parked", async () => {
		const w = await world({ budget: 1000 });
		const builder = await startBuild(w);

		await w.turn(builder, 800);
		w.tokenTotals.set("thread-2", 600);

		const { result, data } = await review(w);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(data?.reason).toBe("Token budget exceeded: 1400 of 1000");
		expect(data?.budgetStage).toBe("ai_review");
		expect(reviewComments(w).at(-1)?.body).toContain("not applied");
	});
});
