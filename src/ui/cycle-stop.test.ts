import { describe, expect, it } from "vitest";
import { StopKind, stopAdvice, stopKind, stopSentence } from "./cycle-stop.js";

const REASONS: [string, StopKind][] = [
	[
		"Evaluator: stalled, the last two rounds moved no criterion. Not passed: c2",
		StopKind.Stalled,
	],
	[
		"Evaluator: the builder went out of scope two rounds in a row: edited x. Not passed: c1",
		StopKind.Drift,
	],
	["Evaluator: rounds exhausted (6 of 6). Not passed: c2", StopKind.Exhausted],
	["Evaluator needs you: confirm the sender", StopKind.Owner],
	["Evaluator did not run: no model", StopKind.Unavailable],
	["Token budget exceeded: 1200 of 1000", StopKind.Budget],
	["build: could not spawn the agent: x", StopKind.Other],
];

describe("stop reasons", () => {
	it.each(REASONS)("%s is %s", (reason, kind) => {
		expect(stopKind(reason)).toBe(kind);
	});

	it("says each stop in a plain sentence, with the round limit for exhaustion", () => {
		expect(stopSentence(REASONS[2]?.[0] ?? "", { maxRounds: 6 })).toBe(
			"The task used all 6 rounds and some criteria are still not passed.",
		);
		expect(stopSentence(REASONS[0]?.[0] ?? "", { maxRounds: 6 })).toBe(
			"The evaluator stopped the task: the last two rounds moved no criterion.",
		);
	});
});

describe("stop advice", () => {
	const actions = [
		{ effect: "answer", label: "Answer and continue" },
		{ effect: "restart", label: "Restart" },
		{ effect: "evalRetry", label: "Repeat the evaluation" },
		{ effect: "cancel", label: "Cancel" },
	];

	it("offers the flow's own action names for the stop", () => {
		expect(stopAdvice(REASONS[0]?.[0] ?? "", actions)).toBe(
			"Edit the contract or the description if the goal is unclear, then use “Restart”. Or use “Cancel”.",
		);
		expect(stopAdvice(REASONS[3]?.[0] ?? "", actions)).toBe(
			"Do what the evaluator asked, then use “Answer and continue” or “Repeat the evaluation”. Or use “Cancel”.",
		);
	});

	it("does not name an action the stage lacks", () => {
		expect(stopAdvice(REASONS[4]?.[0] ?? "", [])).toBe(
			"Check the evaluator's model settings.",
		);
		expect(stopAdvice(REASONS[5]?.[0] ?? "", actions)).toBe(
			"Raise the limit under Tokens and continue. Or use “Cancel”.",
		);
	});
});
