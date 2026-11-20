import { describe, expect, it } from "vitest";
import { Tone } from "../flow/index.js";
import type { Rule, RuleUse } from "../store/index.js";
import { HARD_ACTIONS } from "../ui/index.js";
import { decide } from "./decide.js";
import { action, briefActing, briefWith, STOP } from "./fixtures.js";
import { Verdict } from "./types.js";

const RULE: Rule = {
	id: 1,
	scope: "global",
	text: "Порт всегда 8080.",
	prefer: "answer",
	sourceTask: null,
	sourceAt: null,
	enabled: true,
	uses: 0,
	lastUsedAt: null,
	wrong: 0,
	createdAt: 1,
	updatedAt: 1,
};

const last = (extra: Partial<RuleUse> = {}): RuleUse => ({
	id: 9,
	ruleId: 1,
	taskId: "t",
	counter: 1,
	stage: STOP.stage,
	reason: STOP.reason,
	optionLabel: "Ответить: 8080",
	action: "answer",
	at: 1,
	wrong: false,
	...extra,
});

const verdict = (option: number, extra = {}) =>
	decide({
		brief: briefWith(option),
		rule: RULE,
		stop: STOP,
		last: undefined,
		...extra,
	});

describe("whether Gaffer may act by a rule (ADR 0077)", () => {
	it("acts on an option of the stage that is not on the hard list", () => {
		expect(verdict(0)).toBe(Verdict.Apply);
	});

	it("never takes an option on the hard list, whatever the rule", () => {
		expect(verdict(1)).toBe(Verdict.Hard);

		for (const effect of HARD_ACTIONS) {
			const stop = { ...STOP, actions: [action(effect)] };
			const brief = briefActing(effect);

			expect(decide({ brief, rule: RULE, stop, last: undefined })).toBe(
				Verdict.Hard,
			);
		}
	});

	it("never takes an action the card asks to confirm or named like a merge or a drop", () => {
		for (const [effect, tone] of [
			["dropBranch", Tone.Destructive],
			["deleteRun", Tone.Secondary],
			["mergeNow", Tone.Primary],
		] as const) {
			const stop = {
				...STOP,
				actions: [action(effect, { tone, needsComment: true })],
			};
			const brief = briefActing(effect);

			expect(decide({ brief, rule: RULE, stop, last: undefined })).toBe(
				Verdict.Hard,
			);
		}
	});

	it("never decides a budget stop or a goal's stop", () => {
		expect(verdict(0, { stop: { ...STOP, budget: true } })).toBe(Verdict.Hard);
		expect(verdict(0, { stop: { ...STOP, goal: true } })).toBe(Verdict.Hard);
	});

	it("does not run the same rule twice in a row on the same stop of a task", () => {
		expect(verdict(0, { last: last() })).toBe(Verdict.Loop);
		expect(verdict(0, { last: last({ reason: "another reason" }) })).toBe(
			Verdict.Apply,
		);
		expect(verdict(0, { last: last({ ruleId: 2 }) })).toBe(Verdict.Apply);
	});

	it("does nothing with a rule that is off or gone, or an option the stage lacks", () => {
		expect(verdict(0, { rule: { ...RULE, enabled: false } })).toBe(Verdict.Off);
		expect(verdict(0, { rule: undefined })).toBe(Verdict.Off);
		expect(
			verdict(0, { stop: { ...STOP, actions: [action("aiRetry")] } }),
		).toBe(Verdict.Off);
	});
});
