import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { flagIssue, issueText } from "./issue.js";

const errorAt = (path: PropertyKey[], message = "bad") =>
	new ZodError([{ code: "custom", path, message, input: null }]);

describe("issueText", () => {
	it("joins the path before the message", () => {
		expect(issueText(errorAt(["verify", 0, "name"]))).toBe("verify.0.name bad");
		expect(issueText(errorAt([]))).toBe("bad");
		expect(issueText(new ZodError([]))).toBe("invalid input");
	});
});

describe("flagIssue", () => {
	it("names the settings set flag instead of the field", () => {
		expect(flagIssue(errorAt(["maxAttempts"]))).toEqual({
			flag: "--max-attempts",
			text: "--max-attempts: bad",
		});
		expect(flagIssue(errorAt(["verify", 1, "run"]))?.text).toBe(
			"--verify 1.run: bad",
		);
	});

	it("is null for an empty path, an unknown field or no issue", () => {
		expect(flagIssue(errorAt([]))).toBeNull();
		expect(flagIssue(errorAt(["bogus"]))).toBeNull();
		expect(flagIssue(new ZodError([]))).toBeNull();
	});
});
