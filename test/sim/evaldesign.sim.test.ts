import { afterEach, describe, expect, it } from "vitest";
import {
	acceptedMessage,
	type Proposed,
	readRecord,
} from "../../src/plan/index.js";
import { createSim, type Sim } from "./planner-harness.js";

let current: Sim | undefined;

afterEach(() => current?.v.reset());

const setup = () => {
	current = createSim();

	return current;
};

type Step = { ref: string; text: string; dependsOn: string[] };

const planFrom = (summary: string, steps: Step[]) => ({
	summary,
	tasks: steps.map((step) => ({
		ref: step.ref,
		title: `Task ${step.ref}`,
		description: step.text,
		acceptance: [`${step.ref} is proven by a command`],
		dependsOn: step.dependsOn,
		flow: "код" as const,
		touches: "unknown" as const,
	})),
});

const THIN = planFrom("Fix the module", [
	{ ref: "fix", text: "Fix the reply templates", dependsOn: [] },
]);

const GOOD = planFrom(
	"Continue PR 12: matrix, baseline, fixes, replay, report",
	[
		{
			ref: "matrix",
			text: "Build the case matrix and freeze the hold-out. Offline, free.",
			dependsOn: [],
		},
		{
			ref: "baseline",
			text: "Run the baseline with the source revision and cost (cap $0.30).",
			dependsOn: ["matrix"],
		},
		{
			ref: "fix",
			text: "Fix the defects. Offline, free.",
			dependsOn: ["baseline"],
		},
		{
			ref: "replay",
			text: "Record answers once and replay them offline in CI.",
			dependsOn: ["fix"],
		},
		{
			ref: "report",
			text: "Write the report. Offline, free.",
			dependsOn: ["replay"],
		},
	],
);

// What the scripted planner saw in its seed prompt, and what the tool answered to its first plan.
const runPlanner = async (
	s: Sim,
	goal: string,
	plan: unknown,
	notes?: string,
) => {
	const answers: Proposed[] = [];

	s.sim.agent = ({ tool }) => {
		answers.push(tool(plan));

		return "idle";
	};

	const epic = await s.goal(goal, notes);
	const answer = answers[0];

	if (!answer) {
		throw new Error("the planner never called the tool");
	}

	return { epic, answer, prompt: s.fake.spawned[0]?.prompt ?? "" };
};

describe("evaluation goals through the planner", () => {
	it("seeds the planner with the evaluation rules and accepts a thin plan with a hint", async () => {
		const s = setup();
		const { epic, answer, prompt } = await runPlanner(
			s,
			"Audit and extend the benchmark of the mail reply module",
			THIN,
		);

		expect(prompt).toContain("## Evaluation work");
		expect(prompt).toContain("look for earlier work on the goal");
		expect(answer.ok).toBe(true);
		expect(answer.ok && answer.hint).toContain("Consider:");
		expect(answer.ok && acceptedMessage(answer.plan, answer.hint)).toContain(
			"a frozen hold-out",
		);
		// A hint never blocks: the plan is the draft and the goal reaches review.
		expect(await s.stageOf(epic)).toBe("plan_review");
		expect(readRecord(s.v.store, epic.id)?.draft?.tasks).toHaveLength(1);
	});

	it("gives a complete plan no hint, and lets it run in dependency order", async () => {
		const s = setup();
		const { epic, answer } = await runPlanner(
			s,
			"Сделать бенчмарк для модуля ответов и исправить дефекты",
			GOOD,
		);

		expect(answer.ok && answer.hint).toBeNull();
		expect(await s.stageOf(epic)).toBe("plan_review");

		await s.act(epic, "approvePlanStart");
		await s.tick();

		expect(s.children(epic)).toHaveLength(5);
		expect(await s.stageOf(s.byTitle("Task matrix"))).toBe("claiming");
		expect(await s.stageOf(s.byTitle("Task fix"))).toBe("backlog");
	});

	it("keeps a plain goal's prompt free of evaluation text and gives it no hint", async () => {
		const s = setup();
		const { answer, prompt } = await runPlanner(
			s,
			"Add retry to the HTTP client",
			THIN,
		);

		expect(prompt).not.toContain("Evaluation work");
		expect(prompt).not.toContain("hold-out");
		expect(prompt).toContain("look for earlier work on the goal");
		expect(answer.ok && answer.hint).toBeNull();
	});

	it("reads the architecture notes when the goal itself is vague", async () => {
		const s = setup();
		const { answer, prompt } = await runPlanner(
			s,
			"Improve the module",
			THIN,
			"The check is a benchmark with a hold-out set",
		);

		expect(prompt).toContain("## Evaluation work");
		expect(answer.ok && answer.hint).toContain("baseline");
	});
});
