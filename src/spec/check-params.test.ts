import { describe, expect, it } from "vitest";
import { BlockKind } from "../blocks/index.js";
import { checkEffects } from "./check-effects.js";
import { goto, linesOf, withEffects } from "./test-spec.js";
import type { SpecEffect } from "./types.js";

const lines = (effects: Record<string, SpecEffect>) =>
	linesOf(checkEffects(withEffects(effects)));

const verify = (params: Record<string, unknown>): SpecEffect => ({
	block: BlockKind.Verify,
	params,
	label: "Check",
});

describe("checkEffects params", () => {
	it("lists unknown stage params in stageKeys order", () => {
		expect(lines({ check: verify({ pass: "a", retry: "b" }) })).toEqual([
			'effects.check.params.pass: unknown stage "a"',
			'effects.check.params.retry: unknown stage "b"',
		]);
	});

	it("checks an optional stage param when it is set", () => {
		const note = {
			block: BlockKind.Notify,
			params: { body: "hi", stage: "nowhere" },
			label: "Note",
		};

		expect(lines({ note })).toEqual([
			'effects.note.params.stage: unknown stage "nowhere"',
		]);
	});

	it("reports only the schema issue for bad params", () => {
		expect(lines({ bad: verify({ pass: "nowhere" }) })).toEqual([
			"effects.bad.params.retry: Invalid input: expected string, received undefined",
		]);
	});

	it("tests own stage keys only", () => {
		expect(lines({ go: goto("constructor") })).toEqual([
			'effects.go.params.stage: unknown stage "constructor"',
		]);
	});
});
