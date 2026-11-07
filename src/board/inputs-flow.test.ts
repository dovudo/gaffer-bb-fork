import { describe, expect, it } from "vitest";
import { runActionInput } from "./inputs-flow.js";

const base = { key: "ABC-1", version: 1, effect: "toSecurity" };

describe("runActionInput", () => {
	it("accepts an action with or without a trimmed comment", () => {
		expect(runActionInput.parse(base)).toEqual(base);
		expect(runActionInput.parse({ ...base, comment: "  why  " })).toEqual({
			...base,
			comment: "why",
		});
	});

	it.each([
		["an unknown field", { ...base, force: true }],
		["a blank comment", { ...base, comment: "   " }],
		[
			"a comment over 20000 characters",
			{ ...base, comment: "x".repeat(20001) },
		],
		[
			"an effect name outside the spec rule",
			{ ...base, effect: "To-security" },
		],
		["a missing version", { key: "ABC-1", effect: "triage" }],
	])("refuses %s", (_case, input) => {
		expect(runActionInput.safeParse(input).success).toBe(false);
	});
});
