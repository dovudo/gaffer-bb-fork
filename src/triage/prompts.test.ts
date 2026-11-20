import { describe, expect, it } from "vitest";
import { proposalPrompt } from "./prompts.js";
import { SourceKind, Verdict } from "./types.js";

const source = {
	kind: SourceKind.Thread,
	id: "thr_1",
	ref: "thr_1",
	title: "Hermes update",
	updatedAt: 0,
	link: "@thread:thr_1",
	threadId: "thr_1",
	bbProjectId: "bb-1",
	bbProjectName: "ops",
	task: null,
	column: null,
	note: null,
	status: "idle",
	tail: "",
};

describe("the triage proposal prompt", () => {
	it("asks for the summary in Russian, its first sentence for the board, the rest in English", () => {
		const prompt = proposalPrompt({
			source,
			triage: {
				ref: "thr_1",
				verdict: Verdict.Unfinished,
				stoppedAt: "",
				evidence: "",
			},
			context: "",
			choices: [],
		});

		expect(prompt).toContain(
			'"summary":"<in Russian: where it stopped, and what is left>"',
		);
		expect(prompt).toContain("- summary: write it in Russian");
		expect(prompt).toContain("the other free-text values stay in English");
	});
});
