import { describe, expect, it } from "vitest";
import {
	buildReviewPrompt,
	compactFindings,
	DOCS_ONLY_PATTERNS,
	isDocsOnly,
	parseSummary,
	parseVerdict,
} from "./index.js";

// The cases of gaffer-stack/review/ai-review.test.mjs, so the port keeps the script's behaviour.
describe("review text", () => {
	it("parseVerdict reads the last verdict line and keeps the findings before it", () => {
		expect(parseVerdict("No blocking issues.\nVERDICT: PASS")).toEqual({
			verdict: "PASS",
			findings: "No blocking issues.",
		});
		expect(parseVerdict("- a\nverdict: fail  \n")?.verdict).toBe("FAIL");
		expect(parseVerdict("VERDICT: PASS\nthen\nVERDICT: FAIL")?.verdict).toBe(
			"FAIL",
		);
		expect(parseVerdict("**VERDICT: PASS**")?.verdict).toBe("PASS");
		expect(parseVerdict("looks fine to me")).toBeNull();
		expect(parseVerdict("")).toBeNull();
	});

	it("compactFindings joins bullets and truncates to the limit", () => {
		expect(compactFindings("- a.js:1 — x\n- b.js:2 — y")).toBe(
			"a.js:1 — x | b.js:2 — y",
		);
		expect(compactFindings("1. first\n2) second")).toBe("first | second");
		const long = compactFindings(`- ${"x".repeat(900)}`, 100);

		expect(long).toHaveLength(100);
		expect(long.endsWith("…")).toBe(true);
		expect(compactFindings("plain prose here")).toBe("plain prose here");
	});

	it("buildReviewPrompt names the task, base, commit and forbids edits", () => {
		const prompt = buildReviewPrompt({
			key: "GDM-1",
			title: "Add cube",
			description: "cube(n)",
			base: "main",
			sha: "abcdef123456",
			round: 1,
			maxRounds: 2,
			diffStat: " a | 1 +",
		});

		expect(prompt).toMatch(/task GDM-1/);
		expect(prompt).toMatch(/git diff main\.\.\.HEAD/);
		expect(prompt).toMatch(/Do not modify, create or delete files/);
		expect(prompt).toMatch(/VERDICT: PASS` or `VERDICT: FAIL/);
		expect(prompt).toMatch(/SUMMARY:/);
		expect(prompt).toMatch(/AGENTS\.md or CLAUDE\.md/);
		expect(prompt).toMatch(/round 1 of at most 2/);
		expect(prompt).toContain(
			"Run every command in the foreground and wait for it to finish; start nothing in the background. Never end your turn before the VERDICT line.",
		);
		expect(prompt).toMatch(/say in the SUMMARY what you did not run/);
	});

	it("buildReviewPrompt lists the owner's decisions as overriding the task text", () => {
		const input = {
			key: "GDM-1",
			title: "Add cube",
			description: "cube(n)",
			base: "main",
			sha: "abcdef123456",
			round: 1,
			maxRounds: 2,
			diffStat: "",
		};
		const prompt = buildReviewPrompt({
			...input,
			decisions: [{ question: "Negative n?", answer: "Throw." }],
		});

		expect(prompt).toContain(
			"Owner decisions (the owner's answers to questions about this task; where they differ from the task text, they win",
		);
		expect(prompt).toContain("- Q: Negative n?\n  A: Throw.");
		expect(buildReviewPrompt({ ...input, decisions: [] })).toBe(
			buildReviewPrompt(input),
		);
		expect(buildReviewPrompt(input)).not.toContain("Owner decisions");
	});

	it("parseSummary splits the SUMMARY line from the findings", () => {
		expect(parseSummary("SUMMARY: adds cube()\n- a.js:1 — x")).toEqual({
			summary: "adds cube()",
			rest: "- a.js:1 — x",
		});
		expect(parseSummary("- a.js:1 — x")).toEqual({
			summary: "",
			rest: "- a.js:1 — x",
		});
		expect(parseSummary("**SUMMARY:** fine\nNo blocking issues.").summary).toBe(
			"fine",
		);
		expect(parseSummary(`SUMMARY: ${"x".repeat(900)}`).summary).toHaveLength(
			400,
		);
	});

	it("isDocsOnly needs at least one file and every file to match", () => {
		expect(isDocsOnly(["README.md", "docs/a.png"], DOCS_ONLY_PATTERNS)).toBe(
			true,
		);
		expect(isDocsOnly(["README.md", "src/a.js"], DOCS_ONLY_PATTERNS)).toBe(
			false,
		);
		expect(isDocsOnly([], DOCS_ONLY_PATTERNS)).toBe(false);
		expect(isDocsOnly(["notes.txt"], DOCS_ONLY_PATTERNS)).toBe(true);
	});
});
