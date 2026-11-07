import { describe, expect, it } from "vitest";
import { checkSpec } from "./check.js";
import { linesOf, minimalSpec } from "./test-spec.js";

describe("checkSpec", () => {
	it("accepts a minimal spec", () => {
		expect(checkSpec(minimalSpec())).toEqual([]);
	});

	it("lists stage, then effect, then column issues", () => {
		const spec = {
			...minimalSpec(),
			stages: { ...minimalSpec().stages, todo: { actions: ["nope"] } },
			columns: [],
		};

		expect(linesOf(checkSpec(spec))).toEqual([
			'stages.todo.actions.0: unknown effect "nope"',
			"effects.go: not used by any stage",
			'columns: stage "todo" has no column',
			'columns: stage "needs_human" has no column',
		]);
	});
});
