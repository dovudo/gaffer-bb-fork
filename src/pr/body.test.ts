import { describe, expect, it } from "vitest";
import { prBody } from "./body.js";

const input = {
	key: "ABC-1",
	title: "Add sum",
	description: "Adds sum().",
	verify: [
		{ name: "tests", ok: true, output: "" },
		{ name: "lint", ok: false, output: "x" },
	],
	aiReview: "**AI review: passed.**\n\nSummary: fine.",
	commits: ["abc1234 Add sum"],
};

describe("prBody", () => {
	it("holds the description, the checks, the AI summary and the task key", () => {
		const body = prBody(input);

		expect(body).toContain("## Task ABC-1\n\nAdds sum().");
		expect(body).toContain("- tests: passed");
		expect(body).toContain("- lint: failed");
		expect(body).toContain("Summary: fine.");
		expect(body).toContain("- abc1234 Add sum");
		expect(body.endsWith("Gaffer task: ABC-1")).toBe(true);
	});

	it("says so when there is no AI review, no checks or no description", () => {
		const body = prBody({
			...input,
			description: " ",
			verify: [],
			aiReview: null,
			commits: [],
		});

		expect(body).toContain("Add sum");
		expect(body).toContain("No checks configured.");
		expect(body).toContain("The AI review did not run");
		expect(body).not.toContain("## Commits");
	});

	it("cuts a very long description and review", () => {
		const body = prBody({
			...input,
			description: "d".repeat(9000),
			aiReview: "r".repeat(9000),
		});

		expect(body.length).toBeLessThan(8000);
		expect(body).toContain("...");
	});
});
