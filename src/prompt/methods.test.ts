import { describe, expect, it } from "vitest";
import { contractOf } from "../contract/fixtures.js";
import { Priority } from "../contract/index.js";
import { type EvaluatorInput, evaluatorPrompt } from "./evaluator.js";
import { roundSection } from "./round.js";
import { trizProblems } from "./triz.js";

const input = (over: Partial<EvaluatorInput> = {}): EvaluatorInput => ({
	key: "ABC-7",
	contract: contractOf(),
	progress: "Round 1",
	round: 2,
	maxRounds: 6,
	files: ["src/a.ts"],
	directory: "/wt",
	cut: false,
	tool: "gaffer_verdict",
	now: "2026-03-10T12:00:00.000Z",
	...over,
});
const NEW = ["(want)", "TRIZ", "IS / IS NOT", "Contradiction"];
const PIVOT =
	"Different approach required: the previous approach did not move c1. Contradiction: retries hide the failure but slow every run. Ideal final result: the failure reports itself without retries. Try: inversion (c1)";

describe("prompts without the new data", () => {
	it("evaluator prompt is unchanged by unused inputs and has no method text", () => {
		const plain = evaluatorPrompt(input());

		expect(
			evaluatorPrompt(
				input({ stalled: 0, majorDrift: 0, differentApproach: false }),
			),
		).toBe(plain);

		for (const word of NEW) {
			expect(plain).not.toContain(word);
		}
	});

	it("round section has no method text for a plain instruction", () => {
		const text = roundSection(
			{ number: 2, next: "make c2 render (c2)" },
			contractOf(),
		);

		for (const word of ["Contradiction", "Ideal final result", "(want)"]) {
			expect(text).not.toContain(word);
		}

		expect(text.startsWith("This is round 2.")).toBe(true);
	});
});

describe("prompts with the new data", () => {
	it("marks wants and explains them", () => {
		const base = contractOf();
		const contract = {
			...base,
			criteria: base.criteria.map((item, at) => ({
				...item,
				priority: at === 1 ? Priority.Want : Priority.Must,
			})),
		};
		const text = evaluatorPrompt(input({ contract }));

		expect(text).toContain("The report renders without errors (want) (check:");
		expect(text).toContain("never block `done`");
		expect(roundSection({ number: 2, next: null }, contract)).toContain(
			"- c2: The report renders without errors (want)",
		);
	});

	it("asks for the analysis only near a stop", () => {
		expect(evaluatorPrompt(input({ stalled: 1 }))).toContain("IS / IS NOT");
		expect(evaluatorPrompt(input({ majorDrift: 1 }))).toContain("IS / IS NOT");
		expect(evaluatorPrompt(input({ round: 6 }))).toContain("IS / IS NOT");
		expect(evaluatorPrompt(input({ round: 5 }))).not.toContain("IS / IS NOT");
	});

	it("includes the TRIZ list only when a different approach is required", () => {
		const text = evaluatorPrompt(input({ differentApproach: true }));

		expect(text).toContain("TRIZ principles to choose from:");
		expect(text.match(/^- [a-z -]+: /gm)?.length).toBeGreaterThanOrEqual(10);
		expect(evaluatorPrompt(input())).not.toContain("TRIZ principles");
	});

	it("shows the contradiction and the ideal result at the top of the pivot round", () => {
		const text = roundSection({ number: 3, next: PIVOT }, contractOf());

		expect(
			text.startsWith("A different approach is required this round."),
		).toBe(true);
		expect(text).toContain(
			"Contradiction: retries hide the failure but slow every run",
		);
		expect(text).toContain(
			"Ideal final result: the failure reports itself without retries",
		);
		expect(text.indexOf("Contradiction")).toBeLessThan(
			text.indexOf("This is round 3."),
		);
	});

	it("checks the template", () => {
		expect(trizProblems(PIVOT)).toEqual([]);
		expect(trizProblems("Try: inversion")).not.toEqual([]);
	});
});
