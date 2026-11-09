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
			"gh не найден на машине проекта",
		);
		expect(
			ghFailure("gh", result("bash: gh: command not found", 127)),
		).toContain("gh не найден");
	});

	it("names a gh that is not logged in", () => {
		expect(
			ghFailure(
				"gh",
				result("To get started with GitHub CLI, please run:  gh auth login", 4),
			),
		).toContain("gh не авторизован");
		expect(ghFailure("gh", result("HTTP 401: Bad credentials"))).toContain(
			"gh не авторизован",
		);
	});

	it("keeps gh's own words for any other failure", () => {
		expect(
			ghFailure("gh pr create", result("GraphQL: Head sha can't be blank")),
		).toBe("gh pr create не удался: GraphQL: Head sha can't be blank");
		expect(ghFailure("gh pr view", result("", 9))).toBe(
			"gh pr view не удался: код 9",
		);
	});
});

describe("pushFailure", () => {
	it("tells a rejected push from another failure", () => {
		expect(
			pushFailure("origin", result("! [rejected] a -> a (non-fast-forward)")),
		).toMatch(/^push в origin отклонён: /);
		expect(
			pushFailure(
				"origin",
				result("fatal: Could not read from remote repository"),
			),
		).toMatch(/^push в origin не удался: fatal/);
	});
});
