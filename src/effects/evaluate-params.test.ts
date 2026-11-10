import { describe, expect, it } from "vitest";
import { evaluatorsOf } from "./evaluate-reviewers.js";
import { evaluateParams } from "./params.js";

const params = (over: Record<string, unknown> = {}) =>
	evaluateParams.parse({
		done: "done",
		rework: "working",
		human: "check",
		...over,
	});

describe("evaluate params", () => {
	it("default to six rounds, a fallback and the author Evaluator", () => {
		expect(params()).toMatchObject({
			maxRounds: 6,
			fallback: true,
			author: "Evaluator",
			reasoning: "high",
			permission: "auto",
		});
	});

	it("need the stages it routes to, and wait and plain may be left out", () => {
		expect(evaluateParams.safeParse({ done: "d", rework: "r" }).success).toBe(
			false,
		);
		expect(params().wait).toBeUndefined();
		expect(params().plain).toBeUndefined();
	});

	it("take auto and autoComplete as optional: absent means the old route and the project's setting", () => {
		expect(params().auto).toBeUndefined();
		expect(params().autoComplete).toBeUndefined();
		expect(params({ auto: "done", autoComplete: false })).toMatchObject({
			auto: "done",
			autoComplete: false,
		});
		expect(
			evaluateParams.safeParse({ ...params(), autoComplete: "yes" }).success,
		).toBe(false);
	});

	it("refuse unknown params and a silly number of rounds", () => {
		expect(evaluateParams.safeParse({ ...params(), bogus: 1 }).success).toBe(
			false,
		);
		expect(
			evaluateParams.safeParse({ ...params(), maxRounds: 0 }).success,
		).toBe(false);
		expect(
			evaluateParams.safeParse({ ...params(), maxRounds: 21 }).success,
		).toBe(false);
	});
});

describe("evaluatorsOf", () => {
	it("defaults to the strong pair of the AI review", () => {
		expect(evaluatorsOf(params()).map((entry) => entry.model)).toEqual([
			"gpt-6.1-sol",
			"claude-opus-5-5",
		]);
	});

	it("keeps the listed order and the block's reasoning and permission unless the entry sets its own", () => {
		const list = evaluatorsOf(
			params({
				reasoning: "medium",
				reviewers: [
					{ provider: "claude-code", model: "m1", reasoning: "max" },
					{ provider: "codex", model: "m2" },
				],
			}),
		);

		expect(list).toEqual([
			{
				provider: "claude-code",
				model: "m1",
				reasoning: "max",
				permission: "auto",
			},
			{
				provider: "codex",
				model: "m2",
				reasoning: "medium",
				permission: "auto",
			},
		]);
	});

	it("keeps only the first with fallback off", () => {
		expect(evaluatorsOf(params({ fallback: false }))).toHaveLength(1);
	});
});
