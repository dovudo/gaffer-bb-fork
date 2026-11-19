import { describe, expect, it } from "vitest";
import { briefInput } from "../intake/fixtures.js";
import { parseProposal, parseTriage } from "./schemas.js";

const fenced = (value: unknown) =>
	`text\n\`\`\`json\n${JSON.stringify(value)}\n\`\`\``;
const item = (ref: string, verdict = "finished") => ({
	ref,
	verdict,
	stoppedAt: "stopped",
	evidence: "quote",
});
const proposal = (over: Record<string, unknown> = {}) => ({
	ref: "thr_a",
	summary: "s",
	plan: ["a", "b", "c"],
	project: null,
	brief: briefInput(),
	...over,
});

describe("parseTriage", () => {
	it("accepts one item per ref", () => {
		const parsed = parseTriage(
			fenced({ items: [item("a"), item("b", "unclear")] }),
			["a", "b"],
		);

		expect(parsed.ok && parsed.value.map((entry) => entry.verdict)).toEqual([
			"finished",
			"unclear",
		]);
	});

	it("rejects a wrong verdict, a missing, unknown or repeated ref and prose", () => {
		expect(parseTriage(fenced({ items: [item("a", "да")] }), ["a"]).ok).toBe(
			false,
		);
		expect(parseTriage(fenced({ items: [item("a")] }), ["a", "b"])).toEqual({
			ok: false,
			errors: ["missing ref b"],
		});
		expect(
			parseTriage(fenced({ items: [item("a"), item("z")] }), ["a"]),
		).toEqual({
			ok: false,
			errors: ["unknown ref z"],
		});
		expect(
			parseTriage(fenced({ items: [item("a"), item("a")] }), ["a"]),
		).toEqual({
			ok: false,
			errors: ["repeated ref a"],
		});
		expect(parseTriage("no json here", ["a"]).ok).toBe(false);
		expect(parseTriage(null, ["a"]).ok).toBe(false);
	});
});

describe("parseProposal", () => {
	it("accepts a proposal whose brief passes the intake's validation, and fills size and questionsAsked", () => {
		const { size: _size, questionsAsked: _asked, ...brief } = briefInput();
		const parsed = parseProposal(fenced(proposal({ brief })), "thr_a");

		expect(parsed.ok && parsed.value.brief.size).toBe("task");
		expect(parsed.ok && parsed.value.brief.questionsAsked).toBe(0);
	});

	it("lists the brief's problems with their paths, so the retry can fix them", () => {
		const head = parseProposal(
			fenced(proposal({ brief: { ...briefInput(), title: "" } })),
			"thr_a",
		);
		const risk = parseProposal(
			fenced(
				proposal({
					brief: { ...briefInput(), risks: [{ risk: "x", handledBy: "c99" }] },
				}),
			),
			"thr_a",
		);

		expect(!head.ok && head.errors.join("\n")).toContain("title");
		expect(!risk.ok && risk.errors.join("\n")).toContain("risks.0.handledBy");
	});

	it("wants 3 to 7 plan steps and the asked ref", () => {
		expect(
			parseProposal(fenced(proposal({ plan: ["a", "b"] })), "thr_a").ok,
		).toBe(false);
		expect(
			parseProposal(fenced(proposal({ plan: Array(8).fill("s") })), "thr_a").ok,
		).toBe(false);
		expect(parseProposal(fenced(proposal()), "thr_other")).toEqual({
			ok: false,
			errors: ["ref must be thr_other"],
		});
	});
});
