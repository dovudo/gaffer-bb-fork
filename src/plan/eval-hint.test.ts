import { describe, expect, it } from "vitest";
import { acceptedMessage } from "./accepted.js";
import { evalHint } from "./eval-hint.js";
import { type Plan, PlanFlow } from "./types.js";

const planWith = (...texts: string[]): Plan => ({
	summary: "The plan",
	tasks: texts.map((text, index) => ({
		ref: `t${index}`,
		title: `Task ${index}`,
		description: text,
		acceptance: ["it works"],
		dependsOn: [],
		flow: PlanFlow.Code,
	})),
});

const GOAL = "Build a benchmark for the reply module";

describe("evalHint", () => {
	it("names what an evaluation plan lacks", () => {
		const hint = evalHint(GOAL, "", planWith("Fix the templates"));

		expect(hint).toMatch(/^Consider: /);
		expect(hint).toContain("a frozen hold-out");
		expect(hint).toContain("a baseline run before the fixes");
		expect(hint).toContain("an offline replay of recorded answers");
	});

	it("names only the missing moves", () => {
		const hint = evalHint(
			GOAL,
			"",
			planWith("Freeze the hold-out", "Run the baseline"),
		);

		expect(hint).toContain("an offline replay");
		expect(hint).not.toContain("a frozen hold-out");
		expect(hint).not.toContain("a baseline run");
	});

	it("is silent when the plan has all three, in the summary, a title or a criterion, in either language", () => {
		expect(
			evalHint(GOAL, "", planWith("hold-out, baseline and replay in one")),
		).toBeNull();
		expect(
			evalHint(
				GOAL,
				"",
				planWith("Заморозить холдаут", "Базовый прогон", "Переигровка записей"),
			),
		).toBeNull();
	});

	it("is silent for a goal that is not about evaluation, even for a thin plan", () => {
		expect(
			evalHint("Fix the login redirect", "", planWith("Do it")),
		).toBeNull();
	});

	it("reads the notes of the goal", () => {
		expect(
			evalHint("Improve the module", "Needs a benchmark", planWith("x")),
		).not.toBeNull();
	});
});

describe("acceptedMessage", () => {
	const plan = planWith("a", "b");

	it("is the old text without a hint", () => {
		expect(acceptedMessage(plan, null)).toBe(
			"Plan accepted: 2 tasks. A person reviews it now; stop.",
		);
	});

	it("carries the hint, still as an acceptance", () => {
		const text = acceptedMessage(plan, "Consider: add a hold-out.");

		expect(text).toContain("Plan accepted: 2 tasks.");
		expect(text).toContain("Consider: add a hold-out.");
		expect(text).not.toMatch(/not accepted|refus/i);
	});
});
