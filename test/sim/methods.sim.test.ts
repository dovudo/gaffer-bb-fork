import { afterEach, describe, expect, it } from "vitest";
import { readContract } from "../../src/contract/index.js";
import { reportOf } from "../../src/evaluator/fixtures.js";
import { StageName } from "../../src/flow/index.js";
import { briefInput } from "../../src/intake/fixtures.js";
import { proposeBrief } from "../../src/intake/index.js";
import { intakeWorld } from "../fakes/intake-world.js";
import {
	evaluate,
	evaluatorComments,
	evalWorld,
	giveContract,
	pivotNext,
	startBuild,
	stopAnalysis,
} from "./evaluate-world.js";
import type { World } from "./review-world.js";

let current: World | undefined;

afterEach(() => current?.reset());

const flat = (next: string, over: Record<string, unknown> = {}) =>
	reportOf(["failed", "failed"], { verdict: "continue", next, ...over });

const refusal = (
	seen: Awaited<ReturnType<typeof evaluate>>["seen"],
	at: number,
) => {
	const result = seen[at]?.result;

	return result && !result.ok ? result.error : "";
};

describe("a task done with a want failed", () => {
	it("is done: the want is judged and reported, never blocks", async () => {
		current = await evalWorld({ contract: false });
		const w = current;

		giveContract(w, (draft) => ({
			...draft,
			criteria: draft.criteria.map((item, index) =>
				index === 1 ? { ...item, priority: "want" } : item,
			),
		}));
		await startBuild(w);

		const { result, seen } = await evaluate(w, [
			{ calls: [reportOf(["passed", "failed"])] },
		]);

		expect(seen[0]?.result.ok).toBe(true);
		expect(result.goto).toBe("approval");
		expect(
			readContract(w.store, w.task.id)?.criteria.map((c) => c.status),
		).toEqual(["passed", "failed"]);

		const body = evaluatorComments(w)[0]?.body ?? "";

		expect(body).toContain("all must criteria passed (wants not met: c2)");
		expect(body).toContain(
			"- c2 [failed] The report renders without errors (want)",
		);
		expect(w.spawned.at(-1)?.prompt).toContain("(want)");
	});

	it("is refused when a must failed, and the want does not make the round a stall", async () => {
		current = await evalWorld({ contract: false });
		const w = current;

		giveContract(w, (draft) => ({
			...draft,
			criteria: draft.criteria.map((item, index) =>
				index === 1 ? { ...item, priority: "want" } : item,
			),
		}));
		await startBuild(w);

		const { seen } = await evaluate(w, [
			{
				calls: [
					reportOf(["failed", "passed"]),
					// c2 (a want) passes, c1 (the only must) still fails: a round that moved nothing.
					flat(pivotNext("c1"), {
						criteria: reportOf(["failed", "passed"]).criteria,
					}),
				],
			},
		]);

		expect(refusal(seen, 0)).toContain("done is refused: c1 is failed");
		expect(seen[1]?.result.ok).toBe(true);
		expect(w.core.data.evalStalled).toBe(1);
	});
});

describe("a stall: TRIZ round, then the Kepner-Tregoe analysis on the stop", () => {
	it("refuses a plain pivot, seeds the round with the contradiction, then stops with the analysis", async () => {
		current = await evalWorld();
		const w = current;

		await startBuild(w);

		const one = await evaluate(w, [
			{
				calls: [
					flat(
						"Different approach required: the previous approach did not move c1. Try: x (c1)",
					),
					flat(pivotNext("c1")),
				],
			},
		]);

		expect(refusal(one.seen, 0)).toContain("TRIZ template");
		expect(refusal(one.seen, 0)).toContain("segmentation");
		expect(one.result.goto).toBe("building");
		expect(one.data.evalNext).toBe(pivotNext("c1"));

		await startBuild(w);

		const seed = w.spawned.at(-1)?.prompt ?? "";
		const round = seed.slice(seed.indexOf("## This round"));

		expect(round).toContain(
			"## This round\n\nA different approach is required this round.\nContradiction: more retries hide the failure",
		);
		expect(round).toContain(
			"Ideal final result: the failure reports itself without extra retries",
		);

		const two = await evaluate(w, [
			{
				calls: [
					flat("once more c1"),
					flat("once more c1", { analysis: stopAnalysis() }),
				],
			},
		]);

		expect(refusal(two.seen, 0)).toContain("analysis is required");
		expect(two.result.goto).toBe(StageName.NeedsHuman);
		expect(two.data.reason).toContain("stalled");
		expect(two.data.reason).toContain(
			"most likely cause: the dry run needs a missing environment variable",
		);

		const evaluatorPrompt =
			w.spawned.filter((input) => input.title.startsWith("Evaluate ")).at(-1)
				?.prompt ?? "";

		expect(evaluatorPrompt).toContain("TRIZ principles to choose from:");

		const stop = evaluatorComments(w).at(-1)?.body ?? "";

		expect(stop).toContain("| What | c2 stays failed | c1 passes |");
		expect(stop).toContain(
			"Cheapest test to confirm it: run npm run report -- --dry with the variable set",
		);
	});

	it("takes no analysis when the loop simply goes on", async () => {
		current = await evalWorld();
		const w = current;

		await startBuild(w);

		const { seen, data } = await evaluate(w, [
			{
				calls: [
					reportOf(["passed", "failed"], {
						verdict: "continue",
						next: "now c2 (c2)",
					}),
				],
			},
		]);

		expect(seen[0]?.result.ok).toBe(true);
		expect(data.reason).toBeNull();
		expect(evaluatorComments(w)[0]?.body).not.toContain("IS / IS NOT");
	});
});

describe("an intake brief with risks mapped", () => {
	const live = async () => {
		const w = intakeWorld();

		await w.service.start({
			tracker: w.project.id,
			text: "Send a daily report",
		});
		await w.service.idle();

		return w;
	};

	it("is stored with its risks; a brief that misses an IDEF0 part or maps a risk to nothing is refused", async () => {
		const w = await live();
		const missing = briefInput();

		missing.contract.gates = [];
		missing.contract.assumptions = [];
		missing.contract.outOfScope = [];
		missing.risks = [{ risk: "wrong channel", handledBy: "c7" }];

		const refused = proposeBrief(w.store, "thread-1", missing);

		expect(refused.ok).toBe(false);
		expect(!refused.ok && refused.error).toContain(
			"missing IDEF0 parts: Controls",
		);
		expect(!refused.ok && refused.error).toContain(
			'"c7" is neither a criterion id',
		);

		const good = proposeBrief(w.store, "thread-1", briefInput());

		expect(good.ok && good.value.risks.map((item) => item.handledBy)).toEqual([
			"gate",
			"assumption",
			"c2",
		]);
	});
});
