import { describe, expect, it } from "vitest";
import { EVAL_DESIGN, EVAL_DESIGN_TITLE } from "../prompt/eval-design.js";
import { EVAL_PLAN_RULES } from "./eval-rules.js";
import { plannerPrompt } from "./prompt.js";
import { newRecord } from "./record.js";
import { PlanFlow } from "./types.js";

const input = {
	key: "ABC-1",
	projectName: "Demo",
	record: newRecord("Ship the importer", "Use the queue"),
	maxTasks: 12,
	directory: "/wt/ABC-1.plan",
};

describe("plannerPrompt", () => {
	it("carries the goal, the notes, the limit, the tool and the rules", () => {
		const prompt = plannerPrompt(input);

		expect(prompt).toContain("Ship the importer");
		expect(prompt).toContain("Use the queue");
		expect(prompt).toContain("at most 12 tasks");
		expect(prompt).toContain("gaffer_propose_plan");
		expect(prompt).toContain("read only");
		expect(prompt).toContain("vertical slices");
		expect(prompt).toContain("verifiable");
		expect(prompt).toContain("minimal");
		expect(prompt).toContain("acceptance");
		expect(prompt).toContain("No speculative tasks");
		expect(prompt).not.toContain("sent the previous plan back");
	});

	it("shows the rejected plan and the comment on a rewrite round", () => {
		const prompt = plannerPrompt({
			...input,
			record: {
				...input.record,
				round: 2,
				feedback: "split the parser",
				previous: {
					summary: "old",
					tasks: [
						{
							ref: "x",
							title: "X",
							description: "d",
							acceptance: ["ok"],
							dependsOn: [],
							flow: PlanFlow.Code,
						},
					],
				},
			},
		});

		expect(prompt).toContain("Round 2");
		expect(prompt).toContain("split the parser");
		expect(prompt).toContain('"ref": "x"');
	});
});

const withGoal = (goal: string, notes = "") => ({
	...input,
	record: newRecord(goal, notes),
});

describe("plannerPrompt: earlier work", () => {
	it("always tells the planner to look for earlier work and say so in the summary", () => {
		for (const goal of ["Ship the importer", "Build a benchmark for replies"]) {
			const prompt = plannerPrompt(withGoal(goal));

			expect(prompt).toContain(
				"Before planning, look for earlier work on the goal (open PRs, branches, tickets, notes) and say in the summary whether the plan continues it or replaces it.",
			);
		}
	});
});

describe("plannerPrompt: evaluation goals", () => {
	const evalPrompt = plannerPrompt(
		withGoal("Audit the benchmark of the reply module and fix its defects"),
	);

	it("adds the evaluation rules and the checklist for a goal about checking something", () => {
		expect(evalPrompt).toContain("## Evaluation work");
		expect(evalPrompt).toContain(`## ${EVAL_DESIGN_TITLE}`);
		expect(evalPrompt).toContain(EVAL_DESIGN);

		for (const rule of EVAL_PLAN_RULES) {
			expect(evalPrompt).toContain(`- ${rule}`);
		}

		expect(evalPrompt).toContain("case matrix");
		expect(evalPrompt).toContain("`dependsOn`");
		expect(evalPrompt).toContain("zero-tolerance");
		expect(evalPrompt).toContain("offline, free");
		expect(evalPrompt.indexOf("## Rules")).toBeLessThan(
			evalPrompt.indexOf("## Evaluation work"),
		);
		expect(evalPrompt.indexOf("## Evaluation work")).toBeLessThan(
			evalPrompt.indexOf("## The plan"),
		);
	});

	it("reads the notes too, and Russian goals", () => {
		expect(
			plannerPrompt(withGoal("Improve the module", "Add a hold-out")),
		).toContain("## Evaluation work");
		expect(plannerPrompt(withGoal("Сделать бенчмарк для модуля"))).toContain(
			"## Evaluation work",
		);
	});

	it("leaves the prompt of a plain goal without any of it, and adds nothing else to an evaluation one", () => {
		const plain = plannerPrompt(withGoal("Ship the importer", "Use the queue"));
		const evaluated = plannerPrompt(
			withGoal("Build a benchmark", "Use the queue"),
		);

		expect(plain).not.toContain("Evaluation work");
		expect(plain).not.toContain(EVAL_DESIGN_TITLE);
		expect(plain).not.toContain("hold-out");
		expect(
			evaluated
				.replace(/## Evaluation work[\s\S]*?(?=## The plan)/, "")
				.replace("Build a benchmark", "Ship the importer"),
		).toBe(plain);
	});

	it("keeps every old rule on an evaluation goal", () => {
		for (const rule of [
			"vertical slices",
			"No speculative tasks",
			"verifiable",
		]) {
			expect(evalPrompt).toContain(rule);
		}
	});
});
