import { describe, expect, it } from "vitest";
import { briefInput } from "./fixtures.js";
import { brief } from "./schema.js";
import { validateBrief } from "./validate.js";

describe("validateBrief", () => {
	it("accepts a brief and fills in criterion ids", () => {
		const input = briefInput();

		input.contract.criteria = input.contract.criteria.map((item) => ({
			...item,
			id: item.id === "c1" ? "c1" : "later",
		}));
		input.proposedCriteria = ["later", "later"];
		input.risks = [];

		const checked = validateBrief(input);

		expect(checked.ok && checked.value.proposedCriteria).toEqual(["later"]);
	});

	it("reuses the contract's draft schema for the contract", () => {
		expect(brief.shape.contract).toBeDefined();
		expect(
			validateBrief({ ...briefInput(), contract: undefined }),
		).toMatchObject({
			ok: false,
			errors: [expect.stringMatching(/^contract: /)],
		});
	});

	it("lists every problem at once, whatever part it is in", () => {
		const checked = validateBrief({
			title: " ",
			description: "",
			size: "x",
			flow: "y",
			contract: { goal: "", criteria: [] },
			questionsAsked: -1,
			extra: true,
		});
		const errors = checked.ok ? [] : checked.errors.join("\n");

		for (const part of [
			"title:",
			"description:",
			"size:",
			"flow:",
			"questionsAsked:",
			"contract.goal:",
			"contract.criteria:",
		]) {
			expect(errors).toContain(part);
		}
	});

	it("refuses a status or evidence in the brief, which are the evaluator's", () => {
		const marked = briefInput().contract.criteria.map((item) => ({
			...item,
			status: "passed",
		}));
		const input = {
			...briefInput(),
			contract: { ...briefInput().contract, criteria: marked },
		};

		const checked = validateBrief(input);

		expect(checked.ok).toBe(false);
		expect(checked.ok ? "" : checked.errors.join()).toContain(
			"set by the evaluator",
		);
	});

	it("refuses input that is not an object", () => {
		expect(validateBrief("text").ok).toBe(false);
		expect(validateBrief(null).ok).toBe(false);
	});
});
