import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseFlowSpec } from "../spec/index.js";
import { freshBuildIn } from "./fresh.js";

const flow = (name: string) => {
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

describe("freshBuildIn", () => {
	it("is true for the build stage of a flow with fresh rounds", () => {
		expect(freshBuildIn(flow("claude-sol.v8.flow.json"), "building")).toBe(
			true,
		);
		expect(freshBuildIn(flow("ops.v4.flow.json"), "working")).toBe(true);
	});

	it("is false for an older flow, for other stages and for unknown stages", () => {
		expect(freshBuildIn(flow("claude-sol.v7.flow.json"), "building")).toBe(
			false,
		);
		expect(freshBuildIn(flow("ops.v3.flow.json"), "working")).toBe(false);
		expect(freshBuildIn(flow("claude-sol.v8.flow.json"), "evaluating")).toBe(
			false,
		);
		expect(freshBuildIn(flow("claude-sol.v8.flow.json"), "nowhere")).toBe(
			false,
		);
	});
});
