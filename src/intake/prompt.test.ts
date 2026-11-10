import { describe, expect, it } from "vitest";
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
