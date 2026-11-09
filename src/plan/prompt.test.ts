import { describe, expect, it } from "vitest";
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
