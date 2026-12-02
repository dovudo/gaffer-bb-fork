import { describe, expect, it } from "vitest";
import { contextOf } from "./facts.js";
import { TP6_BRIEF, TP6_FACTS } from "./fixtures-tp6.js";
import {
	TPOPS8_AGENT_QUESTION,
	TPOPS8_BRIEF,
	TPOPS8_FACTS,
} from "./fixtures-tpops8.js";
import { judgeBrief } from "./validate.js";

const KEYS = new Set(["TPOPS-8", "TP-6", "TP-10"]);
const context = contextOf(TPOPS8_FACTS);
const errorsOf = (input: unknown) => {
	const judged = judgeBrief(input, context, KEYS);

	return judged.ok ? [] : judged.errors;
};

describe("judgeBrief (ADR 0069)", () => {
	it("accepts the expected briefs of the example tasks TPOPS-8 and TP-6", () => {
		expect(errorsOf(TPOPS8_BRIEF)).toEqual([]);
		expect(judgeBrief(TP6_BRIEF, contextOf(TP6_FACTS), KEYS)).toMatchObject({
			ok: true,
		});
	});

	it("refuses the agent's own question as the owner's question", () => {
		const errors = errorsOf({
			...TPOPS8_BRIEF,
			question: TPOPS8_AGENT_QUESTION,
		});

		expect(errors.length).toBeGreaterThan(0);
		expect(errors.every((error) => error.startsWith("question"))).toBe(true);
	});

	it("names an action the stage does not offer", () => {
		const options = [
			{ ...TPOPS8_BRIEF.options[0], action: "approve" },
			TPOPS8_BRIEF.options[1],
		];

		expect(errorsOf({ ...TPOPS8_BRIEF, options })).toEqual([
			expect.stringContaining(
				'options[0].action: "approve" is not an action of this stage',
			),
		]);
	});

	it("wants a message for an action that takes text, and none for one that takes none", () => {
		const options = [
			{ ...TPOPS8_BRIEF.options[0], message: "" },
			{ ...TPOPS8_BRIEF.options[2], message: "Отложи задачу." },
		];

		expect(errorsOf({ ...TPOPS8_BRIEF, options })).toEqual([
			expect.stringContaining(
				"options[0].message: rework gives the agent a text",
			),
			expect.stringContaining("options[1].message: backlog takes no text"),
		]);
	});

	it("refuses a recommendation outside the options and two equal labels", () => {
		const options = [TPOPS8_BRIEF.options[0], TPOPS8_BRIEF.options[0]];

		expect(errorsOf({ ...TPOPS8_BRIEF, options, recommended: 2 })).toEqual([
			"recommended: 2 names no option (0-based)",
			"options: two options have the same label",
		]);
	});

	it("wants a reason and a closing recommendation for a stale task", () => {
		const reason = "Похоже, это уже сделано в основной версии.";

		expect(
			errorsOf({ ...TPOPS8_BRIEF, stale: true, staleReason: reason }),
		).toEqual([]);
		expect(
			judgeBrief(
				{
					...TP6_BRIEF,
					stale: true,
					staleReason: "Уже сделано в другой задаче.",
				},
				contextOf(TP6_FACTS),
				KEYS,
			),
		).toEqual({
			ok: false,
			errors: [
				"recommended: a stale task's recommended option closes or re-plans it",
			],
		});
	});

	it("refuses a stale task without a reason", () => {
		expect(errorsOf({ ...TPOPS8_BRIEF, stale: true, recommended: 2 })).toEqual([
			"staleReason: say why the task is stale",
		]);
	});

	it("checks the schema: lengths, two or three options, strict fields", () => {
		expect(
			errorsOf({
				...TPOPS8_BRIEF,
				goal: "Цель ".repeat(40),
				options: [TPOPS8_BRIEF.options[0]],
				extra: 1,
			}),
		).toEqual(
			expect.arrayContaining([
				expect.stringMatching(/^goal: /),
				expect.stringMatching(/^options: /),
				expect.stringMatching(/^brief: |extra/),
			]),
		);
	});

	it("wants Russian in verified and details", () => {
		expect(
			errorsOf({
				...TPOPS8_BRIEF,
				verified: "git status clean",
				details: "see PROGRESS.md",
			}),
		).toEqual([
			"verified: write it in Russian",
			"details: write it in Russian",
		]);
	});
});
