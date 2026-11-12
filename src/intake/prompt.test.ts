import { describe, expect, it } from "vitest";
import { EVAL_DESIGN, EVAL_DESIGN_TITLE } from "../prompt/eval-design.js";
import { intakePrompt } from "./prompt.js";

const input = {
	projectName: "Demo",
	text: "Send a daily report",
	directory: "/wt/int",
	clone: true,
};

describe("intakePrompt", () => {
	it("shows the project runbook as a section before the request, and tells the interviewer to add only what is new", () => {
		const prompt = intakePrompt({
			...input,
			runbook: "Run make dev\nNever touch prod",
		});

		expect(prompt).toContain("## Project runbook");
		expect(prompt).toContain("Run make dev\nNever touch prod");
		expect(prompt.indexOf("## Project runbook")).toBeLessThan(
			prompt.indexOf("The person wrote:"),
		);
		expect(prompt).toContain(
			"Put in contract.runbook only what you learned that it does not already say",
		);
	});

	it("cuts the runbook at 8000 characters", () => {
		const prompt = intakePrompt({ ...input, runbook: "q".repeat(9000) });

		expect(prompt).toContain("q".repeat(8000));
		expect(prompt).not.toContain("q".repeat(8001));
	});

	it("is exactly the old prompt without a runbook", () => {
		const old = intakePrompt(input);

		expect(intakePrompt({ ...input, runbook: null })).toBe(old);
		expect(intakePrompt({ ...input, runbook: "  " })).toBe(old);
		expect(old).not.toContain("runbook:\n");
		expect(old).not.toContain("## Project runbook");
		expect(old).toContain(
			"You change nothing: no file edits, no commits, no commands that write.\n\nThe person wrote:",
		);
	});
});

describe("intakePrompt: evaluation requests", () => {
	const evalInput = {
		...input,
		text: "Audit the benchmark of the mail reply module",
	};

	it("adds the checklist before the request, with the order to propose it, for a request about evaluation", () => {
		const prompt = intakePrompt(evalInput);

		expect(prompt).toContain(`## ${EVAL_DESIGN_TITLE}`);
		expect(prompt).toContain(EVAL_DESIGN);
		expect(prompt).toContain('section "Tasks that must be evaluated"');
		expect(prompt).toContain("PROPOSE these moves as options");
		expect(prompt.indexOf(EVAL_DESIGN_TITLE)).toBeLessThan(
			prompt.indexOf("The person wrote:"),
		);
	});

	it("sits after the runbook when there is one, and reads Russian requests", () => {
		const prompt = intakePrompt({ ...evalInput, runbook: "Run make dev" });

		expect(prompt.indexOf("## Project runbook")).toBeLessThan(
			prompt.indexOf(EVAL_DESIGN_TITLE),
		);
		expect(
			intakePrompt({ ...input, text: "Нужен бенчмарк для классификатора" }),
		).toContain(EVAL_DESIGN_TITLE);
	});

	it("is byte for byte the old prompt for a request that is not about evaluation", () => {
		const prompt = intakePrompt(input);

		expect(prompt).not.toContain(EVAL_DESIGN_TITLE);
		expect(prompt).not.toContain("Tasks that must be evaluated");
		expect(prompt).toContain(
			"You change nothing: no file edits, no commits, no commands that write.\n\nThe person wrote:",
		);
		// The same prompt with the request swapped for an evaluation one differs only by the block.
		const swapped = intakePrompt({ ...input, text: "Build a benchmark" });

		expect(
			swapped.replace(
				/\n\n## How to design[\s\S]*?(?=\n\nThe person wrote:)/,
				"",
			),
		).toBe(prompt.replace("Send a daily report", "Build a benchmark"));
	});
});
