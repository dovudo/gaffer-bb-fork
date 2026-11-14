import { afterEach, describe, expect, it } from "vitest";
import { readContract } from "../../src/contract/index.js";
import { evaluateEffectWith } from "../../src/effects/evaluate.js";
import { evaluateParams } from "../../src/effects/params.js";
import { reportOf } from "../../src/evaluator/fixtures.js";
import { StageName } from "../../src/flow/index.js";
import { KANBAN_SPEC } from "../../src/spec/index.js";
import { fakeContext } from "../fakes/context.js";
import { replayContext, stopMessage } from "../fakes/replay-context.js";
import { InterruptAt } from "../fakes/replay-types.js";
import {
	evaluate,
	evaluatorClock,
	evaluatorComments,
	evalWorld,
	giveContract,
	PARAMS,
	pivotNext,
	type Script,
	startBuild,
	stopAnalysis,
} from "./evaluate-world.js";
import type { World } from "./review-world.js";

let current: World | undefined;

afterEach(() => current?.reset());

const world = async (options: Parameters<typeof evalWorld>[0] = {}) => {
	current = await evalWorld(options);

	return current;
};

const statuses = (w: World) =>
	readContract(w.store, w.task.id)?.criteria.map((item) => item.status);

const more = (
	statusPair: [
		"passed" | "failed" | "pending",
		"passed" | "failed" | "pending",
	],
	next: string,
	over: Record<string, unknown> = {},
) => reportOf(statusPair, { verdict: "continue", next, ...over });

const evaluatorThreads = (w: World) =>
	w.spawned.filter((input) => input.title.startsWith("Evaluate "));

const loopKeys = (data: object) =>
	Object.keys(data).filter(
		(key) => key.startsWith("eval") || key.startsWith("wait"),
	);

describe("done", () => {
	it("in round 1: the task goes on by the flow's old route, criteria are recorded, the loop's data is gone", async () => {
		const w = await world();
		const builder = await startBuild(w);
		const { result, data } = await evaluate(w, [{ calls: [reportOf()] }]);

		expect(result.goto).toBe("approval");
		expect(statuses(w)).toEqual(["passed", "passed"]);
		expect(readContract(w.store, w.task.id)?.criteria[0]?.evidence).toBe(
			"evidence of c1",
		);
		expect(loopKeys(data)).toEqual([]);
		expect(data.reason).toBeNull();
		expect(data.threadId).toBe(builder);

		const comments = evaluatorComments(w);

		expect(comments).toHaveLength(1);
		expect(comments[0]?.body).toContain(
			"**Evaluator · round 1/6: all criteria passed.**",
		);
		expect(comments[0]?.body).toContain(
			"- c1 [passed] The report job is scheduled for 09:00 - evidence of c1",
		);
	});

	it("the evaluator is another thread with its own role and tool, reads a copy, and gets the facts", async () => {
		const w = await world();
		await startBuild(w);
		await evaluate(w, [{ calls: [reportOf()] }]);

		const [spawn] = evaluatorThreads(w);

		expect(spawn?.preset).toMatchObject({
			name: "evaluator",
			providerId: "codex",
			modelId: "gpt-6.1-sol",
		});
		expect(spawn?.metadata).toEqual({
			gafferRole: "evaluator",
			gafferTask: w.task.id,
		});
		expect(spawn?.worktreePath).toBe("/wt/ABC-1.ai-review");
		expect(spawn?.prompt).toContain("You are the evaluator of task ABC-1.");
		expect(spawn?.prompt).toContain("wrote it");
		expect(spawn?.prompt).toContain("- src/a.ts");
		expect(w.git.addDetachedWorktree).toHaveBeenCalledWith(
			"/wt/ABC-1",
			"/wt/ABC-1.ai-review",
			"abc1234567",
			expect.anything(),
			null,
		);
		expect(w.git.removeWorktree).toHaveBeenCalledWith(
			"/wt/ABC-1",
			"/wt/ABC-1.ai-review",
			expect.anything(),
		);
		expect(w.git.numstat).toHaveBeenCalledWith(
			"/wt/ABC-1",
			"main",
			"HEAD",
			expect.anything(),
		);
	});

	it("a task without git is judged in its plain directory, with no copy and no file list", async () => {
		const w = await world();
		await startBuild(w);
		const { branch: _branch, ...plain } = w.core.data;

		w.core.data = { ...plain, noGit: true, worktreePath: "/wt/OPS-1" };
		await evaluate(w, [{ calls: [reportOf()] }]);

		const [spawn] = evaluatorThreads(w);

		expect(spawn?.worktreePath).toBe("/wt/OPS-1");
		expect(spawn?.prompt).toContain("This task has no git repository.");
		expect(w.git.addDetachedWorktree).not.toHaveBeenCalled();
		expect(w.git.numstat).not.toHaveBeenCalled();
	});

	it("an owner criterion nobody confirmed leads to a person", async () => {
		const w = await world({ contract: false });

		giveContract(w, (draft) => ({
			...draft,
			criteria: [
				...draft.criteria,
				{
					id: "c3",
					text: "The owner likes the wording",
					check: { kind: "owner", how: "ask the owner" },
				},
			],
		}));
		await startBuild(w);

		const done = {
			...reportOf(),
			criteria: [
				...reportOf().criteria,
				{ id: "c3", status: "pending", evidence: null },
			],
		};
		const { result, data } = await evaluate(w, [{ calls: [done] }]);

		expect(result.goto).toBe("review");
		expect(statuses(w)).toEqual(["passed", "passed", "pending"]);
		expect(evaluatorComments(w)[0]?.body).toContain(
			"a person must act before it is finished",
		);
		expect(loopKeys(data)).toEqual([]);
	});

	it("a gated action leads to a person even when every criterion passed", async () => {
		const w = await world();
		await startBuild(w);
		const { result } = await evaluate(w, [
			{ calls: [reportOf(["passed", "passed"], { gate: true })] },
		]);

		expect(result.goto).toBe("review");
	});
});

describe("done is refused", () => {
	it("with a failed criterion: the evaluator is told, nothing is recorded, and it can still send the builder back", async () => {
		const w = await world();
		await startBuild(w);
		const { result, seen } = await evaluate(w, [
			{
				calls: [
					reportOf(["passed", "failed"]),
					more(["passed", "failed"], "make c2 render"),
				],
			},
		]);

		expect(seen[0]?.result).toMatchObject({ ok: false });
		expect(seen[0]?.result.ok === false && seen[0].result.error).toContain(
			"done is refused: c2 is failed",
		);
		expect(seen[1]?.result).toMatchObject({ ok: true });
		expect(result.goto).toBe("building");
		expect(statuses(w)).toEqual(["passed", "failed"]);
	});

	it("an evaluator that insists on done is never believed: the task waits for a person, nothing passes", async () => {
		const w = await world();
		await startBuild(w);
		const refused = reportOf(["passed", "failed"]);
		const { result, data } = await evaluate(w, [
			{ calls: [refused], afterNudge: [refused] },
			{ calls: [refused], afterNudge: [refused] },
		]);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(data.reason).toContain("Evaluator did not run");
		expect(data.reason).toContain("gave no verdict");
		expect(statuses(w)).toEqual(["pending", "pending"]);
		expect(evaluatorThreads(w)).toHaveLength(2);
	});

	it("next that names no criterion is refused", async () => {
		const w = await world();
		await startBuild(w);
		const { result, seen } = await evaluate(w, [
			{
				calls: [
					more(["passed", "failed"], "please improve the code"),
					more(["passed", "failed"], "make c2 render"),
				],
			},
		]);

		expect(seen[0]?.result.ok === false && seen[0].result.error).toContain(
			"next must name the id of a criterion still to do (c2)",
		);
		expect(result.goto).toBe("building");
		expect(w.core.data.evalNext).toBe("make c2 render");
	});
});

describe("continue: the loop", () => {
	it("two rounds and done: the second round is a fresh thread seeded from the contract and the evaluator's instructions", async () => {
		const w = await world();
		const first = await startBuild(w);

		w.core.data = { ...w.core.data, attempts: 1 };

		const one = await evaluate(w, [
			{
				calls: [
					more(["passed", "failed"], "make c2 render: run the dry run (c2)"),
				],
			},
		]);

		expect(one.result.goto).toBe("building");
		expect(one.data.attempts).toBe(0);
		expect(one.data).toMatchObject({
			evalRound: 1,
			evalProgress: [1],
			evalStalled: 0,
			evalMajorDrift: 0,
			evalNext: "make c2 render: run the dry run (c2)",
		});
		expect(evaluatorComments(w)[0]?.body).toContain(
			"**Evaluator · round 1/6: criteria are still open, the builder goes on.**",
		);
		expect(evaluatorComments(w)[0]?.body).toContain(
			"Next: make c2 render: run the dry run (c2)",
		);

		const second = await startBuild(w);

		expect(second).not.toBe(first);
		expect(w.stopped).toContain(first);

		const seed = w.spawned.at(-1)?.prompt ?? "";

		expect(seed.indexOf("## Definition of done")).toBeLessThan(
			seed.indexOf("## This round"),
		);
		expect(seed).toContain("### Criteria");
		expect(seed).toContain("c1 [passed]");
		expect(seed).toContain("This is round 2.");
		expect(seed).toContain("make c2 render: run the dry run (c2)");
		expect(seed).toContain("first read PROGRESS.md and DECISIONS.md");
		expect(seed).toContain("- c2: The report renders without errors");
		expect(seed).not.toContain("- c1: The report job");

		const two = await evaluate(w, [{ calls: [reportOf()] }]);

		expect(two.result.goto).toBe("approval");
		expect(statuses(w)).toEqual(["passed", "passed"]);
		expect(loopKeys(two.data)).toEqual([]);
		expect(evaluatorComments(w)).toHaveLength(2);
		expect(evaluatorComments(w)[1]?.body).toContain(
			"round 2/6: all criteria passed",
		);
	});

	it("rounds exhausted: a person gets the list of what is not passed", async () => {
		const w = await world();
		await startBuild(w);
		w.core.data = {
			...w.core.data,
			evalRound: 5,
			evalProgress: [0, 0, 1, 1, 1],
		};

		const { result, data } = await evaluate(w, [
			{
				calls: [
					more(["passed", "failed"], "still c2", { analysis: stopAnalysis() }),
				],
			},
		]);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(data.reason).toBe(
			"Evaluator: rounds exhausted (6 of 6). Not passed: c2 The report renders without errors Analysis (IS / IS NOT table in the evaluator's comment): most likely cause: the dry run needs a missing environment variable. Cheapest test: run npm run report -- --dry with the variable set",
		);
		expect(evaluatorComments(w)[0]?.body).toContain(
			"round 6/6: rounds exhausted",
		);
	});

	it("the limit is the block's maxRounds", async () => {
		const w = await world();
		await startBuild(w);

		const { result, data } = await evaluate(
			w,
			[
				{
					calls: [
						more(["passed", "failed"], "c2 again", {
							analysis: stopAnalysis(),
						}),
					],
				},
			],
			{ maxRounds: 1 },
		);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(data.reason).toContain("rounds exhausted (1 of 1)");
	});
});

describe("drift", () => {
	it("minor: the next round starts with the revert instruction, then a clean round finishes", async () => {
		const w = await world();
		await startBuild(w);

		const one = await evaluate(w, [
			{
				calls: [
					more(["passed", "failed"], "make c2 render (c2)", {
						drift: "minor",
						driftNote:
							"scratch.txt and notes/old.md are not needed by any criterion",
					}),
				],
			},
		]);

		expect(one.result.goto).toBe("building");
		expect(one.data.evalNext).toBe(
			"Revert these unrelated changes: scratch.txt and notes/old.md are not needed by any criterion. Then: make c2 render (c2)",
		);
		expect(one.data.evalMajorDrift).toBe(0);
		expect(evaluatorComments(w)[0]?.body).toContain(
			"Drift (minor): scratch.txt",
		);

		await startBuild(w);

		expect(w.spawned.at(-1)?.prompt).toContain(
			"Revert these unrelated changes: scratch.txt",
		);

		const two = await evaluate(w, [{ calls: [reportOf()] }]);

		expect(two.result.goto).toBe("approval");
	});

	it("an evaluator cannot finish a task that drifted: done with drift is refused", async () => {
		const w = await world();
		await startBuild(w);
		const { seen } = await evaluate(w, [
			{
				calls: [
					reportOf(["passed", "passed"], {
						drift: "minor",
						driftNote: "a.txt",
					}),
					more(["passed", "passed"], "revert and recheck c1", {
						drift: "minor",
						driftNote: "a.txt",
					}),
				],
			},
		]);

		expect(seen[0]?.result.ok === false && seen[0].result.error).toContain(
			"drift is minor: the verdict must be continue",
		);
		expect(seen[1]?.result.ok).toBe(true);
	});

	it("major: the round fails, the progress is not credited; a second major in a row goes to a person with the list", async () => {
		const w = await world();
		await startBuild(w);

		const one = await evaluate(w, [
			{
				calls: [
					more(["passed", "pending"], pivotNext("c2"), {
						drift: "major",
						driftNote: "src/billing/charge.ts: out of scope",
					}),
				],
			},
		]);

		expect(one.result.goto).toBe("building");
		expect(one.data).toMatchObject({
			evalMajorDrift: 1,
			evalProgress: [0],
			evalStalled: 1,
		});
		expect(one.data.evalNext).toMatch(
			/^Revert these out-of-scope changes and do not repeat them: src\/billing\/charge\.ts: out of scope\. Then: /,
		);

		await startBuild(w);

		const two = await evaluate(w, [
			{
				calls: [
					more(["passed", "pending"], "do c2", {
						drift: "major",
						driftNote: "src/billing/charge.ts again and the send gate",
						analysis: stopAnalysis(),
					}),
				],
			},
		]);

		expect(two.result.goto).toBe(StageName.NeedsHuman);
		expect(two.data.reason).toContain(
			"went out of scope two rounds in a row: src/billing/charge.ts again and the send gate",
		);
		expect(two.data.reason).toContain("Not passed: c2");
	});

	it("a clean round between two majors starts the count again", async () => {
		const w = await world();
		await startBuild(w);
		const major = (note: string, next: string) =>
			more(["passed", "failed"], next, { drift: "major", driftNote: note });
		const pivot = pivotNext("c2");

		await evaluate(w, [{ calls: [major("first", pivot)] }]);
		expect(w.core.data.evalMajorDrift).toBe(1);

		await evaluate(w, [
			{
				calls: [
					more(["passed", "passed"], "recheck c1 after the revert", {
						drift: "minor",
						driftNote: "x.txt",
					}),
				],
			},
		]);
		expect(w.core.data.evalMajorDrift).toBe(0);
		expect(w.core.data.evalStalled).toBe(0);

		const third = await evaluate(w, [{ calls: [major("third", pivot)] }]);

		expect(third.result.goto).toBe("building");
		expect(third.data.evalMajorDrift).toBe(1);
	});
});

describe("progress and stalling", () => {
	const flat = (next: string) => more(["failed", "failed"], next);
	const PIVOT = pivotNext("c1");

	it("a round that moved nothing needs a different approach once; the second flat round stops the task", async () => {
		const w = await world();
		await startBuild(w);

		const one = await evaluate(w, [
			{ calls: [flat("try again on c1"), flat(PIVOT)] },
		]);

		expect(
			one.seen[0]?.result.ok === false && one.seen[0].result.error,
		).toContain('next must start with "Different approach required:');
		expect(one.result.goto).toBe("building");
		expect(one.data).toMatchObject({
			evalRound: 1,
			evalStalled: 1,
			evalPivoted: true,
			evalProgress: [0],
			evalNext: PIVOT,
		});

		await startBuild(w);
		expect(w.spawned.at(-1)?.prompt).toContain(PIVOT);

		const two = await evaluate(w, [
			{
				calls: [
					more(["failed", "failed"], "once more c1", {
						analysis: stopAnalysis(),
					}),
				],
			},
		]);

		expect(two.result.goto).toBe(StageName.NeedsHuman);
		expect(two.data.reason).toMatch(
			/^Evaluator: stalled, the last two rounds moved no criterion\. Not passed: c1 .*c2 .*\. Last instructions: once more c1 Analysis \(IS \/ IS NOT table in the evaluator's comment\): most likely cause: the dry run needs a missing environment variable\. Cheapest test: run npm run report -- --dry with the variable set$/,
		);
		expect(two.data.evalRound).toBe(2);
		expect(evaluatorThreads(w)).toHaveLength(2);
	});

	it("a round that passed one more criterion is progress and clears the stall", async () => {
		const w = await world();
		await startBuild(w);
		await evaluate(w, [{ calls: [flat(PIVOT)] }]);
		await startBuild(w);

		const two = await evaluate(w, [
			{ calls: [more(["passed", "failed"], "now c2 (c2)")] },
		]);

		expect(two.result.goto).toBe("building");
		expect(two.data).toMatchObject({
			evalStalled: 0,
			evalPivoted: false,
			evalProgress: [0, 1],
			evalRound: 2,
		});
	});
});

describe("wait", () => {
	const waiting = (over: Record<string, unknown>) =>
		reportOf(["passed", "pending"], {
			verdict: "wait",
			waitFor: "the file holds ok",
			...over,
		});

	it("a wait without waitUntil, with a time beyond 24 hours and in the past are all refused, then a valid one goes to waiting", async () => {
		const w = await world();
		await startBuild(w);
		const { result, data, seen } = await evaluate(w, [
			{
				calls: [
					waiting({ waitUntil: null }),
					waiting({ waitUntil: "2026-03-11T12:00:01Z" }),
					waiting({ waitUntil: "2026-03-10T11:00:00Z" }),
					waiting({ waitUntil: "2026-03-10T12:03:00Z" }),
				],
			},
		]);

		const errors = seen.map((item) =>
			item.result.ok ? "ok" : item.result.error,
		);

		expect(errors[0]).toContain("wait needs waitUntil");
		expect(errors[1]).toContain("more than 24 hours ahead");
		expect(errors[2]).toContain("in the past");
		expect(errors[3]).toBe("ok");
		expect(result.goto).toBe("waiting");
		expect(data).toMatchObject({
			waitUntil: "2026-03-10T12:03:00Z",
			waitFor: "the file holds ok",
			evalNext:
				"The wait is over: check the file holds ok, update PROGRESS.md.",
		});
		expect(data.evalRound ?? 0).toBe(0);
		expect(statuses(w)).toEqual(["passed", "pending"]);
	});

	it("with no wait route at all it says so", async () => {
		const w = await world();
		await startBuild(w);

		const effect = evaluateEffectWith(
			evaluatorClock(w, [
				{ calls: [waiting({ waitUntil: "2026-03-10T12:03:00Z" })] },
			]),
		)(
			w.effectPorts,
			evaluateParams.parse({
				done: "approval",
				rework: "building",
				human: "review",
			}),
		);
		const result = await effect.run(fakeContext(w.core.data));

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.(w.core.data).reason).toBe(
			"wait is not supported by this flow",
		);
	});
});

describe("owner", () => {
	it("goes to a person with the question", async () => {
		const w = await world();
		await startBuild(w);
		const { result, data } = await evaluate(w, [
			{
				calls: [
					reportOf(["passed", "pending"], {
						verdict: "owner",
						question: "Approve the wording of the report?",
					}),
				],
			},
		]);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(data.reason).toBe(
			"Evaluator needs you: Approve the wording of the report?",
		);
	});
});

describe("the evaluator is not available", () => {
	it("no provider offers a model: a person decides, with the reasons, and nothing passes", async () => {
		const w = await world();
		await startBuild(w);
		w.catalogs.set("codex", { available: false, loadError: null, models: [] });
		w.catalogs.set("claude-code", {
			available: true,
			loadError: "auth_required",
			models: [],
		});

		const { result, data } = await evaluate(w, []);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(data.reason).toContain(
			"Evaluator did not run: no evaluator is available",
		);
		expect(data.reason).toContain("codex/gpt-6.1-sol: provider not available");
		expect(data.reason).toContain("claude-code/claude-opus-5-5: auth_required");
		expect(statuses(w)).toEqual(["pending", "pending"]);
		expect(evaluatorThreads(w)).toHaveLength(0);
		expect(evaluatorComments(w)[0]?.body).toContain("Evaluator did not run.");
		expect(evaluatorComments(w)[0]?.body).toContain("unchecked");
	});

	it("the fallback evaluates when the first model is not offered, and the comment says so", async () => {
		const w = await world();
		await startBuild(w);
		w.catalogs.set("codex", { available: false, loadError: null, models: [] });

		const { result } = await evaluate(w, [{ calls: [reportOf()] }]);

		expect(result.goto).toBe("approval");
		expect(evaluatorThreads(w)[0]?.preset).toMatchObject({
			providerId: "claude-code",
			modelId: "claude-opus-5-5",
		});
		expect(evaluatorComments(w)[0]?.body).toContain(
			"Reviewed by the fallback reviewer claude-opus-5-5: the primary is unavailable - codex/gpt-6.1-sol",
		);
	});

	it("a thread that ends as an error: the next candidate evaluates", async () => {
		const w = await world();
		await startBuild(w);

		const { result } = await evaluate(w, [
			{ calls: [], becomes: "error" },
			{ calls: [reportOf()] },
		]);

		expect(result.goto).toBe("approval");
		expect(w.stopped).toContain("thread-2");
		expect(evaluatorThreads(w)).toHaveLength(2);
	});

	it("never the builder's own model: it is skipped with a note", async () => {
		const w = await world();

		w.store.updateSettings(w.project.id, { presetName: "opus-plan" });
		await startBuild(w);
		w.catalogs.set("codex", { available: false, loadError: null, models: [] });

		const { result, data } = await evaluate(w, []);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(data.reason).toContain(
			"claude-code/claude-opus-5-5: same as the builder model, skipped",
		);
		expect(evaluatorThreads(w)).toHaveLength(0);
	});

	it("an evaluator that stops without a verdict is nudged once in the same thread", async () => {
		const w = await world();
		await startBuild(w);

		const { result } = await evaluate(w, [
			{ calls: [], afterNudge: [reportOf()] },
		]);

		expect(result.goto).toBe("approval");
		expect(evaluatorThreads(w)).toHaveLength(1);
		expect(w.sent.map((sent) => sent.text)).toEqual([
			expect.stringContaining("Call the tool gaffer_verdict now"),
		]);
	});

	it("a thread that does not finish in time is not replaced and not trusted", async () => {
		const w = await world();
		await startBuild(w);

		const { result, data } = await evaluate(
			w,
			[{ calls: [], becomes: "active" }],
			{ waitSeconds: 10 },
		);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(data.reason).toContain("ended as timeout");
		expect(evaluatorThreads(w)).toHaveLength(1);
		expect(w.stopped).toContain("thread-2");
	});
});

describe("the tool: who may answer", () => {
	it("the builder's thread and an old evaluator are refused while the evaluator works; its verdict stands; afterwards even it is refused", async () => {
		const w = await world();
		const builder = await startBuild(w);
		const { result, seen } = await evaluate(w, [
			{ calls: [reportOf()], strays: [builder, "thread-9"] },
		]);

		expect(seen.map((item) => [item.threadId, item.result.ok])).toEqual([
			[builder, false],
			["thread-9", false],
			["thread-2", true],
		]);
		expect(seen[0]?.result).toEqual({
			ok: false,
			error: "this thread is not evaluating any task",
		});
		expect(result.goto).toBe("approval");
		expect(statuses(w)).toEqual(["passed", "passed"]);

		const { submitVerdict } = await import("../../src/evaluator/index.js");

		expect(submitVerdict(w.store, "thread-2", reportOf(), Date.now())).toEqual({
			ok: false,
			error: "the evaluation of this task is not waiting for this thread",
		});
		expect(w.store.getVerdictData(w.task.id)).toBeUndefined();
	});

	it("an evaluator of another task cannot judge this one", async () => {
		const w = await world();
		const other = w.store.createTask({
			projectId: w.project.id,
			title: "other",
		});

		w.store.attachThread({
			taskId: other.id,
			threadId: "thread-other",
			presetName: "evaluator",
			title: "Evaluate OTHER",
		});
		await startBuild(w);

		const { seen } = await evaluate(w, [
			{ calls: [reportOf()], strays: ["thread-other"] },
		]);

		expect(seen[0]).toMatchObject({
			threadId: "thread-other",
			result: {
				ok: false,
				error: "the evaluation of this task is not waiting for this thread",
			},
		});
		expect(w.store.getVerdictData(other.id)).toBeUndefined();
	});
});

describe("budget", () => {
	it("the evaluator's turn uses up the task's budget: its report is a comment, not applied, the task is parked at the stage", async () => {
		const w = await world({ budget: 1000 });
		const builder = await startBuild(w);

		w.store.recordThreadTokens(builder, 800);
		w.tokenTotals.set("thread-2", 600);

		const { result, data } = await evaluate(w, [{ calls: [reportOf()] }]);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(data.reason).toBe("Token budget exceeded: 1400 of 1000");
		expect(data.budgetStage).toBe("evaluating");
		expect(statuses(w)).toEqual(["pending", "pending"]);
		expect(evaluatorComments(w).at(-1)?.body).toContain("not applied");
	});
});

describe("a task without a contract", () => {
	it("goes straight on by the flow's route: no thread, no comment, no data change", async () => {
		const w = await world({ contract: false });
		await startBuild(w);
		const before = { ...w.core.data };
		const { result, data } = await evaluate(w, []);

		expect(result).toEqual({ goto: "approval" });
		expect(data).toEqual(before);
		expect(evaluatorThreads(w)).toHaveLength(0);
		expect(evaluatorComments(w)).toHaveLength(0);
	});

	it("a flow that names where such a task goes sends it there", async () => {
		const w = await world({ contract: false });
		await startBuild(w);
		const { result } = await evaluate(w, [], { plain: "review" });

		expect(result.goto).toBe("review");
	});
});

describe("engine restart in the middle of an evaluation", () => {
	const launch = (
		w: World,
		checkpoints: { name: string; at: InterruptAt }[],
		stored: Parameters<typeof replayContext>[3] = [],
		scripts: Script[] = [{ calls: [reportOf()] }],
	) => {
		const replay = replayContext(w.core.data, "launch-1", checkpoints, stored);
		const effect = evaluateEffectWith(evaluatorClock(w, scripts))(
			w.effectPorts,
			evaluateParams.parse(PARAMS),
		);

		return { replay, done: effect.run(replay.context) };
	};

	it("after the verdict was read and before it was recorded: the second launch records it once, with one evaluator and one comment", async () => {
		const w = await world();
		await startBuild(w);
		const stop = { name: "evaluate: record", at: InterruptAt.Before };
		const first = launch(w, [stop]);

		await expect(first.done).rejects.toThrow(stopMessage(stop));
		expect(statuses(w)).toEqual(["pending", "pending"]);

		const second = launch(w, [], first.replay.stored, []);
		const result = await second.done;

		expect(result.goto).toBe("approval");
		expect(statuses(w)).toEqual(["passed", "passed"]);
		expect(evaluatorThreads(w)).toHaveLength(1);
		expect(evaluatorComments(w)).toHaveLength(1);
		expect(second.replay.ran.every((key) => !key.includes("spawn"))).toBe(true);
	});

	it("a crash inside the wait: the evaluator went on while the plugin was down, and the verdict it stored is read on restart", async () => {
		const w = await world();
		await startBuild(w);
		const stop = { name: "evaluate: wait", at: InterruptAt.After };
		const first = launch(w, [stop]);

		await expect(first.done).rejects.toThrow("replay stopped after");

		// The thread is idle by now and its verdict is in the store.
		const second = launch(w, [], first.replay.stored, []);
		const result = await second.done;

		expect(result.goto).toBe("approval");
		expect(evaluatorThreads(w)).toHaveLength(1);
		expect(evaluatorComments(w)).toHaveLength(1);
	});

	it("a replay of a finished evaluation does not judge again", async () => {
		const w = await world();
		await startBuild(w);
		const effect = evaluateEffectWith(
			evaluatorClock(w, [{ calls: [reportOf()] }]),
		)(w.effectPorts, evaluateParams.parse(PARAMS));
		const context = fakeContext(w.core.data);
		const first = await effect.run(context);
		const second = await effect.run(context.rerun());

		expect(second.goto).toBe(first.goto);
		expect(evaluatorThreads(w)).toHaveLength(1);
		expect(evaluatorComments(w)).toHaveLength(1);
		expect(statuses(w)).toEqual(["passed", "passed"]);
	});
});

describe("the round's token slice", () => {
	it("a builder over its slice is stopped, the round goes to the evaluator, who is told", async () => {
		const w = await world();

		w.store.updateSettings(w.project.id, { roundTokenLimit: 1000 });
		const builder = await startBuild(w);

		w.tokenTotals.set(builder, 1500);

		expect(await w.handlers.round(builder)).toBe(true);
		expect(w.core.data.evalCut).toBe(true);
		expect(w.stopped).toContain(builder);
		expect(w.sync().effect).toBe("built");
		expect(
			w.store
				.listComments(w.task.id)
				.some((comment) =>
					comment.body.includes(
						"used 1500 tokens, over the round limit of 1000",
					),
				),
		).toBe(true);

		// The round still gets its evaluation, and the evaluator is told the builder was cut.
		w.core.effectName = null;
		await evaluate(w, [
			{ calls: [more(["passed", "failed"], "go on with c2 (c2)")] },
		]);

		expect(evaluatorThreads(w)[0]?.prompt).toContain(
			"reached the round token limit",
		);
		expect(w.core.data.evalCut).toBeUndefined();
	});

	it("is a third of the task's budget when there is one", async () => {
		const w = await world({ budget: 900_000 });
		const builder = await startBuild(w);

		w.tokenTotals.set(builder, 299_000);
		expect(await w.handlers.round(builder)).toBe(false);

		w.tokenTotals.set(builder, 301_000);
		expect(await w.handlers.round(builder)).toBe(true);
	});

	it("is the setting's default of three million without a budget", async () => {
		const w = await world();
		const builder = await startBuild(w);

		w.tokenTotals.set(builder, 2_999_999);
		expect(await w.handlers.round(builder)).toBe(false);

		w.tokenTotals.set(builder, 3_000_001);
		expect(await w.handlers.round(builder)).toBe(true);
	});

	it("is marked once, even when the sweep and the idle event both see it", async () => {
		const w = await world();

		w.store.updateSettings(w.project.id, { roundTokenLimit: 100 });
		const builder = await startBuild(w);

		w.tokenTotals.set(builder, 500);
		await w.handlers.round(builder);
		await w.handlers.round(builder);
		await w.turn(builder, 500);

		expect(
			w.store
				.listComments(w.task.id)
				.filter((comment) => comment.body.includes("over the round limit")),
		).toHaveLength(1);
	});

	it("an idle event over the slice marks the round and still completes the stage", async () => {
		const w = await world();

		w.store.updateSettings(w.project.id, { roundTokenLimit: 100 });
		const builder = await startBuild(w);

		await w.turn(builder, 500);

		expect(w.core.data.evalCut).toBe(true);
		expect(w.sync().effect).toBe("built");
	});

	it("does nothing for a build that is not fresh (an older flow)", async () => {
		const old = await evalWorld({ spec: KANBAN_SPEC });

		current = old;
		old.store.updateSettings(old.project.id, { roundTokenLimit: 100 });
		const builder = await startBuild(old);

		old.tokenTotals.set(builder, 500);

		expect(await old.handlers.round(builder)).toBe(false);
		expect(old.core.data.evalCut).toBeUndefined();
	});
});

describe("the stage hook the wait stage will use", () => {
	it("a wait verdict leaves the data a waker needs and a way out by hand", async () => {
		const w = await world();
		await startBuild(w);
		await evaluate(w, [
			{
				calls: [
					reportOf(["passed", "pending"], {
						verdict: "wait",
						waitUntil: "2026-03-10T13:00:00Z",
						waitFor: "ok is in ready.txt",
					}),
				],
			},
		]);

		expect(w.core.data.waitUntil).toBe("2026-03-10T13:00:00Z");
		expect(w.core.data.waitFor).toBe("ok is in ready.txt");

		// The flow's stage offers `wakeNow`, which goes back to building (a fresh round with the instruction).
		await startBuild(w);

		expect(w.spawned.at(-1)?.prompt).toContain(
			"The wait is over: check ok is in ready.txt, update PROGRESS.md.",
		);
	});
});
