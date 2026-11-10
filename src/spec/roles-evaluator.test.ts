import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseFlowSpec } from "./parse.js";
import { rolesOf } from "./roles.js";
import type { FlowSpec } from "./types.js";

const flow = (name: string): FlowSpec => {
	const parsed = parseFlowSpec(
		JSON.parse(
			readFileSync(
				new URL(`../../flows-proposed/${name}`, import.meta.url),
				"utf8",
			),
		),
	);

	if (!("spec" in parsed)) {
		throw new Error(parsed.issues.join("; "));
	}

	return parsed.spec;
};

const stagesWith = (spec: FlowSpec, role: "builder" | "attention"): string[] =>
	Object.keys(spec.stages).filter((stageId) => rolesOf(spec, stageId)[role]);

// ADR 0048: roles come from the pinned spec. The evaluator and the wait are machine work; a person is called only
// where the flow hands the task over (ADR 0052).
describe("stage roles of the evaluator flows", () => {
	it("ops.v4: working builds; evaluating and waiting are machine, check and needs_human call for a person", () => {
		const spec = flow("ops.v4.flow.json");

		expect(stagesWith(spec, "builder")).toEqual(["working"]);
		expect(stagesWith(spec, "attention")).toEqual(["check", "needs_human"]);
		expect(rolesOf(spec, "evaluating")).toEqual({
			builder: false,
			attention: false,
		});
		expect(rolesOf(spec, "waiting")).toEqual({
			builder: false,
			attention: false,
		});
	});

	it("claude-sol.v8: building builds; evaluating and waiting are machine", () => {
		const spec = flow("claude-sol.v8.flow.json");

		expect(stagesWith(spec, "builder")).toEqual(["building"]);
		expect(stagesWith(spec, "attention")).toEqual([
			"review",
			"needs_human",
			"pr_open",
			"plan_review",
		]);
		expect(rolesOf(spec, "evaluating").attention).toBe(false);
		expect(rolesOf(spec, "waiting").attention).toBe(false);
	});

	it("the two stages say it outright, so a later action cannot turn them into attention", () => {
		for (const name of ["ops.v4.flow.json", "claude-sol.v8.flow.json"]) {
			const spec = flow(name);

			expect(spec.stages.evaluating?.attention).toBe(false);
			expect(spec.stages.waiting?.attention).toBe(false);
		}
	});
});
