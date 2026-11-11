import { describe, expect, it } from "vitest";
import { briefInput } from "./fixtures.js";
import { icomPresent } from "./icom.js";
import { validateBrief } from "./validate.js";

const errorsOf = (input: unknown) => {
	const checked = validateBrief(input);

	return checked.ok ? [] : checked.errors;
};

describe("IDEF0 completeness", () => {
	it("accepts the fixture brief", () => {
		expect(validateBrief(briefInput()).ok).toBe(true);
	});

	it("refuses a brief without Controls and lists the part", () => {
		const input = briefInput();

		input.contract.gates = [];
		input.contract.assumptions = [];
		input.contract.outOfScope = [];
		input.risks = [];

		expect(errorsOf(input)).toEqual([
			expect.stringContaining("missing IDEF0 parts: Controls"),
		]);
	});

	it("refuses a brief without Mechanisms and one without Inputs, listing both", () => {
		const input = briefInput();

		input.description = "short";
		input.contract.runbook = null;
		input.contract.criteria = input.contract.criteria.map((item) => ({
			...item,
			check: { kind: "owner" as never, how: "ask" },
		}));

		const [line] = errorsOf(input);

		expect(line).toContain("Inputs");
		expect(line).toContain("Mechanisms");
		expect(line).not.toContain("Controls");
	});

	it("takes a runbook as the Mechanisms of owner-only criteria", () => {
		const base = briefInput();
		const input = {
			...base,
			contract: {
				...base.contract,
				runbook: "Run npm test" as string | null,
				criteria: base.contract.criteria.map((item) => ({
					...item,
					check: { kind: "owner" as never, how: "ask" },
				})),
			},
		};
		const checked = validateBrief(input);

		if (!checked.ok) {
			throw new Error(checked.errors.join("; "));
		}

		expect(icomPresent(checked.value).Mechanisms).toBe(true);
	});
});

describe("risks", () => {
	it("default to none and are kept", () => {
		const { risks: _risks, ...rest } = briefInput();
		const bare = validateBrief(rest);

		expect(bare.ok && bare.value.risks).toEqual([]);

		const full = validateBrief(briefInput());

		expect(full.ok && full.value.risks).toHaveLength(3);
	});

	it("must be handled by a real criterion or by a named list that has entries", () => {
		const input = briefInput();

		input.risks = [
			{ risk: "a", handledBy: "c9" },
			{ risk: "b", handledBy: "gate" },
		];
		input.contract.gates = [];

		expect(errorsOf(input)).toEqual([
			expect.stringContaining(
				'risks.0.handledBy: "c9" is neither a criterion id',
			),
			expect.stringContaining(
				'risks.1.handledBy: "gate" is named but contract has no such entry',
			),
		]);
	});

	it("allows outOfScope and assumption when the lists have entries", () => {
		const input = briefInput();

		input.risks = [
			{ risk: "a", handledBy: "outOfScope" },
			{ risk: "b", handledBy: "assumption" },
		];

		expect(errorsOf(input)).toEqual([]);
	});
});
