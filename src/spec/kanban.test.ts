import { describe, expect, it } from "vitest";
import { KANBAN_SPEC } from "./kanban.js";
import { parseFlowSpec } from "./parse.js";

describe("KANBAN_SPEC", () => {
	it("parses to itself, in the same key order", () => {
		const result = parseFlowSpec(KANBAN_SPEC);

		expect(result).toStrictEqual({ spec: KANBAN_SPEC });

		if (!("spec" in result)) {
			return;
		}

		expect(Object.keys(result.spec)).toEqual(Object.keys(KANBAN_SPEC));
		expect(Object.keys(result.spec.stages)).toEqual(
			Object.keys(KANBAN_SPEC.stages),
		);
		expect(Object.keys(result.spec.effects)).toEqual(
			Object.keys(KANBAN_SPEC.effects),
		);
	});
});
