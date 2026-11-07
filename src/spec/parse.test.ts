import { describe, expect, it } from "vitest";
import { parseFlowSpec } from "./parse.js";
import { minimalSpec } from "./test-spec.js";

const spec = minimalSpec();

const issuesOf = (input: unknown): string[] => {
	const result = parseFlowSpec(input);

	return "issues" in result ? result.issues : [];
};

describe("parseFlowSpec", () => {
	it("returns a valid spec unchanged", () => {
		expect(parseFlowSpec(spec)).toStrictEqual({ spec });
	});

	it("rejects input that is not an object", () => {
		expect(issuesOf("x")).toEqual([
			"spec: Invalid input: expected object, received string",
		]);
	});

	it("lists every shape issue", () => {
		expect(issuesOf({ ...spec, name: "", columns: 1 })).toEqual([
			"name: Too small: expected string to have >=1 characters",
			"columns: Invalid input: expected array, received number",
		]);
	});

	it("reports a bad record key with the key rule", () => {
		const stages = { ...spec.stages, Building: { actions: [] } };
		const effects = { ...spec.effects, Mark_merged: spec.effects.go };

		expect(issuesOf({ ...spec, stages, effects })).toEqual([
			"stages.Building: stage id must start with a lowercase letter and use only a-z, 0-9 and _",
			"effects.Mark_merged: effect name must start with a lowercase letter and use only letters and digits",
		]);
	});

	it("runs the cross-reference checks once the shape is valid", () => {
		const claim = { block: "claim", params: { next: "buildng" }, label: "C" };
		const stages = { todo: { actions: ["toString", "go", "claim"] } };

		expect(
			issuesOf({ ...spec, stages, effects: { ...spec.effects, claim } }),
		).toEqual([
			'stages.todo.actions.0: unknown effect "toString"',
			"stages: needs_human stage is required",
			'effects.go.params.stage: unknown stage "needs_human"',
			'effects.claim.params.next: unknown stage "buildng"',
			'columns.1.stage: unknown stage "needs_human"',
		]);
	});
});
