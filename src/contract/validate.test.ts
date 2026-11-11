import { describe, expect, it } from "vitest";
import { draftOf } from "./fixtures.js";
import { validateContract, validateDraft } from "./validate.js";

const errorsOf = (input: unknown) => {
	const checked = validateDraft(input);

	return checked.ok ? [] : checked.errors;
};

describe("validateDraft", () => {
	it("accepts a complete draft and fills the defaults of a minimal one", () => {
		expect(validateDraft(draftOf()).ok).toBe(true);

		const minimal = validateDraft({
			goal: "Do it",
			criteria: [{ text: "It works", check: { kind: "owner", how: "ask" } }],
		});

		expect(minimal).toEqual({
			ok: true,
			value: {
				goal: "Do it",
				criteria: [
					{
						id: "c1",
						text: "It works",
						check: { kind: "owner", how: "ask" },
						priority: "must",
					},
				],
				gates: [],
				assumptions: [],
				outOfScope: [],
				runbook: null,
			},
		});
	});

	it("numbers criteria without an id around the ids that are taken", () => {
		const input = {
			...draftOf(),
			criteria: [
				{ id: "c1", text: "a", check: { kind: "owner", how: "x" } },
				{ text: "b", check: { kind: "owner", how: "x" } },
				{ id: "c3", text: "c", check: { kind: "owner", how: "x" } },
				{ text: "d", check: { kind: "owner", how: "x" } },
			],
		};
		const checked = validateDraft(input);

		expect(checked.ok && checked.value.criteria.map((item) => item.id)).toEqual(
			["c1", "c2", "c3", "c4"],
		);
	});

	it("refuses an empty goal and a criterion with no way to check", () => {
		const input = {
			...draftOf(),
			goal: "  ",
			criteria: [
				{ id: "c1", text: "Fine", check: { kind: "command", how: " " } },
				{ id: "c2", text: "Also", check: { kind: "command" } },
			],
		};

		expect(errorsOf(input)).toEqual([
			"goal: goal must not be empty",
			"criteria.0.check.how: check.how (how it is verified) must not be empty",
			"criteria.1.check.how: Invalid input: expected string, received undefined",
		]);
	});

	it("refuses no criteria and more than 20", () => {
		const one = draftOf().criteria[0];
		const many = Array.from({ length: 21 }, (_, index) => ({
			...one,
			id: `c${index + 1}`,
		}));

		expect(errorsOf({ ...draftOf(), criteria: [] })).toEqual([
			"criteria: at least one criterion is required",
		]);
		expect(errorsOf({ ...draftOf(), criteria: many })).toEqual([
			"criteria: at most 20 criteria are allowed",
		]);
		expect(validateDraft({ ...draftOf(), criteria: many.slice(1) }).ok).toBe(
			true,
		);
	});

	it("refuses a repeated id, even next to other problems", () => {
		const [first] = draftOf().criteria;
		const input = {
			...draftOf(),
			goal: "",
			criteria: [first, { ...first, text: "again" }],
		};

		expect(errorsOf(input)).toEqual([
			"goal: goal must not be empty",
			'criteria: id "c1" is used more than once',
		]);
	});

	it("refuses an unknown kind and says that status and evidence are the evaluator's", () => {
		const input = {
			...draftOf(),
			criteria: [
				{
					id: "c1",
					text: "a",
					check: { kind: "guess", how: "x" },
					status: "passed",
					evidence: "trust me",
				},
			],
			gates: [{ kind: "launch", note: "x" }],
		};
		const errors = errorsOf(input);

		expect(errors).toHaveLength(3);
		expect(errors).toContain(
			"criteria.0: status and evidence are set by the evaluator; remove them",
		);
		expect(
			errors.some((line) => line.startsWith("criteria.0.check.kind")),
		).toBe(true);
		expect(errors.some((line) => line.startsWith("gates.0.kind"))).toBe(true);
	});

	it("refuses things that are not a contract at all", () => {
		expect(errorsOf(null).length).toBeGreaterThan(0);
		expect(errorsOf("goal").length).toBeGreaterThan(0);
	});
});

describe("validateContract", () => {
	it("checks a stored contract, including unique ids", () => {
		const stored = {
			...draftOf(),
			criteria: draftOf().criteria.map((item) => ({
				...item,
				id: "c1",
				status: "pending",
				evidence: null,
			})),
		};

		expect(validateContract(stored)).toEqual({
			ok: false,
			errors: ['criteria: id "c1" is used more than once'],
		});
	});
});
