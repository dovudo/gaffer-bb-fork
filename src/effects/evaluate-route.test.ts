import { describe, expect, it } from "vitest";
import type { Decision } from "../evaluator/index.js";
import type { BoardData } from "../flow/index.js";
import { doneTarget, resultOf, unjudged } from "./evaluate-route.js";
import { evaluateParams } from "./params.js";

const params = (over: Record<string, unknown> = {}) =>
	evaluateParams.parse({
		done: "check",
		auto: "done",
		rework: "working",
		human: "review",
		...over,
	});

const decision = (route: Decision["route"]): Decision => ({
	route,
	data: {},
});
const latest: BoardData = { taskId: "t1", evalRound: 2, evalCut: true };

describe("doneTarget (ADR 0056)", () => {
	it.each([
		["a gate, completing by itself", true, true, "review"],
		["a gate, a person checks", true, false, "review"],
		["no gate, completing by itself", false, true, "done"],
		["no gate, a person checks", false, false, "check"],
	])("%s", (_name, human, autoComplete, goto) => {
		expect(doneTarget(human, params({ autoComplete }))).toBe(goto);
	});

	it("a flow without `auto` keeps its old route in both modes", () => {
		const { auto: _auto, ...old } = params();

		expect(doneTarget(false, { ...old, autoComplete: true })).toBe("check");
		expect(doneTarget(false, { ...old, autoComplete: false })).toBe("check");
	});

	it("an unresolved autoComplete is a person's check, never a completion", () => {
		expect(doneTarget(false, params())).toBe("check");
	});
});

describe("resultOf done", () => {
	it("records which commit the evaluator passed, after the loop's data is reset", () => {
		const result = resultOf(
			decision({ to: "done", human: false }),
			params({ autoComplete: true }),
			"abc123",
		);

		expect(result.goto).toBe("done");
		expect(result.data?.(latest)).toEqual({
			taskId: "t1",
			reason: null,
			judgedDone: { sha: "abc123" },
		});
	});

	it("a round that goes back, waits or parks removes an earlier verdict", () => {
		const verdict = { ...latest, judgedDone: { sha: "x" } };

		for (const route of [
			{ to: "rework", next: "c2" },
			{ to: "human", reason: "Evaluator: stalled" },
		] as const) {
			const out = resultOf(decision(route), params({ autoComplete: true }));

			expect(out.data?.(verdict)).not.toHaveProperty("judgedDone");
		}
	});

	it("an evaluation that did not run removes it too", () => {
		const out = unjudged({ goto: "needs_human" });

		expect(
			out.data?.({ ...latest, judgedDone: { sha: "x" } }),
		).not.toHaveProperty("judgedDone");
		expect(out.goto).toBe("needs_human");
	});
});
