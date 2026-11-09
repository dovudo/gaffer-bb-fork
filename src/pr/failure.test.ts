import { describe, expect, it } from "vitest";
import { ghFailure, pushFailure } from "./failure.js";

const result = (output: string, code: number | null = 1) => ({
	ok: false,
	code,
	stdout: "",
	output,
});

describe("ghFailure", () => {
	it("names a missing gh for a spawn error and for shell exit 127", () => {
		expect(ghFailure("gh", result("spawn gh ENOENT", null))).toContain(
			"gh is not installed on the project machine",
		);
		expect(
			ghFailure("gh", result("bash: gh: command not found", 127)),
		).toContain("gh is not installed");
	});

	it("names a gh that is not logged in", () => {
		expect(
			ghFailure(
				"gh",
				result("To get started with GitHub CLI, please run:  gh auth login", 4),
			),
		).toContain("gh is not authorized");
		expect(ghFailure("gh", result("HTTP 401: Bad credentials"))).toContain(
			"gh is not authorized",
		);
	});

	it("keeps gh's own words for any other failure", () => {
		expect(
			ghFailure("gh pr create", result("GraphQL: Head sha can't be blank")),
		).toBe("gh pr create failed: GraphQL: Head sha can't be blank");
		expect(ghFailure("gh pr view", result("", 9))).toBe(
			"gh pr view failed: code 9",
		);
	});
});

describe("pushFailure", () => {
	it("tells a rejected push from another failure", () => {
		expect(
			pushFailure("origin", result("! [rejected] a -> a (non-fast-forward)")),
		).toMatch(/^push to origin rejected: /);
		expect(
			pushFailure(
				"origin",
				result("fatal: Could not read from remote repository"),
			),
		).toMatch(/^push to origin failed: fatal/);
	});
});
