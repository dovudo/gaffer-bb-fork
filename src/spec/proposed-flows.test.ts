import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseFlowSpec } from "./parse.js";

const read = (name: string): unknown =>
	JSON.parse(
		readFileSync(
			new URL(`../../flows-proposed/${name}`, import.meta.url),
			"utf8",
		),
	);

// The flows the coordinator applies to enable the agent's questions (ADR 0045) must be valid specs.
describe("flows-proposed", () => {
	it.each([
		"claude-sol.flow.json",
		"ops.flow.json",
		"ops.v2.flow.json",
		"ops.v3.flow.json",
		"claude-sol.v7.flow.json",
		"ops.v4.flow.json",
		"claude-sol.v8.flow.json",
		"ops.v5.flow.json",
		"claude-sol.v9.flow.json",
		"claude-sol.v10.flow.json",
		"ops.v6.flow.json",
	])(
		"%s parses and lists ask in the build stage and answer in needs_human",
		(name) => {
			const parsed = parseFlowSpec(read(name));

			expect(parsed).toHaveProperty("spec");
			if (!("spec" in parsed)) {
				return;
			}

			const { stages, effects } = parsed.spec;
			const building = Object.values(stages).find((stage) =>
				stage.actions.includes("ask"),
			);

			expect(building?.actions).toContain("ask");
			expect(stages.needs_human?.actions).toContain("answer");
			expect(effects.ask?.block).toBe("ask");
			expect(effects.answer?.block).toBe("answer");
		},
	);
});
