import { describe, expect, it } from "vitest";
import { RuleOutcomeKind, ruleOutcomeOf } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { contextOf } from "./facts.js";
import { TPOPS8_BRIEF, TPOPS8_FACTS } from "./fixtures-tpops8.js";
import { buildBriefPrompt } from "./prompt.js";
import { submitBrief } from "./tool.js";
import { judgeBrief } from "./validate.js";

// The owner's rules in the briefer (ADR 0077): given in the prompt, named by id, checked by the tool.
const FACTS = {
	...TPOPS8_FACTS,
	rules: [
		{
			id: 4,
			text: "Когда спрашивают, куда встраивать разбор почты, — встраивать в текущий.",
		},
	],
};
const KEYS = new Set(["TPOPS-8"]);
const applied = (id: number, option: number) => ({
	...TPOPS8_BRIEF,
	appliedRule: {
		id,
		option,
		why: "Агент снова спрашивает, куда встраивать разбор почты.",
	},
});
const errorsOf = (input: unknown) => {
	const judged = judgeBrief(input, contextOf(FACTS), KEYS);

	return judged.ok ? [] : judged.errors;
};

describe("owner rules in the brief (ADR 0077)", () => {
	it("gives the rules with their numbers and says never to stretch one", () => {
		const prompt = buildBriefPrompt(FACTS);

		expect(prompt).toContain("- rule 4: Когда спрашивают, куда встраивать");
		expect(prompt).toContain("Never stretch a rule");
		expect(prompt).toContain("when in doubt do not apply any");
		expect(buildBriefPrompt(TPOPS8_FACTS)).toContain(
			"## The owner's rules (decisions the owner made once for stops like this)\nNone.",
		);
	});

	it("accepts a rule it was given and an option that exists", () => {
		expect(errorsOf(applied(4, 0))).toEqual([]);
	});

	it("refuses a rule it was not given and an option that does not exist", () => {
		expect(errorsOf(applied(5, 0))).toEqual([
			expect.stringContaining(
				"appliedRule.id: rule 5 is not one of the owner's rules",
			),
		]);
		expect(
			errorsOf({
				...applied(4, 2),
				options: TPOPS8_BRIEF.options.slice(0, 2),
				recommended: 0,
			}),
		).toEqual(["appliedRule.option: 2 names no option (0-based)"]);
	});

	it("stores the named rule as pending with the brief", () => {
		const store = openStore();
		const project = store.createProject({ prefix: "TPOPS", name: "Ops" });
		const task = store.createTask({ projectId: project.id, title: "t" });

		store.queueBrief(task.id, 7);
		store.startBrief(task.id, 7, 1000);
		store.armBrief(task.id, 7, JSON.stringify(contextOf(FACTS)), 500);
		store.setBriefThread(task.id, 7, "thr-brief", "model");

		expect(submitBrief(store, "thr-brief", applied(4, 1)).ok).toBe(true);
		expect(ruleOutcomeOf(store.getBrief(task.id)?.ruleOutcome ?? null)).toEqual(
			{
				ruleId: 4,
				kind: RuleOutcomeKind.Pending,
				reason: null,
			},
		);
	});
});
