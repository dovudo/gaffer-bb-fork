import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";

// The next flow versions add stage actions to needs_human and nothing else: every other stage, effect and
// parameter stays as in the version before, so applying them changes no running task's path.
const validate = ["flow", "validate", "flow.json"];
const ctx = { cwd: "/work" };
const fresh = versionedClis();
const text = (name: string) =>
	readFileSync(
		new URL(`../../flows-proposed/${name}`, import.meta.url),
		"utf8",
	);

type Spec = {
	stages: Record<string, { actions: string[] }>;
	effects: Record<string, unknown>;
};

const parsed = (name: string): Spec => JSON.parse(text(name));

// The spec without the added actions: what must equal the version before.
const without = (spec: Spec, added: string[]): Spec => ({
	...spec,
	stages: Object.fromEntries(
		Object.entries(spec.stages).map(([name, stage]) => [
			name,
			{
				...stage,
				actions: stage.actions.filter((action) => !added.includes(action)),
			},
		]),
	),
	effects: Object.fromEntries(
		Object.entries(spec.effects).filter(([name]) => !added.includes(name)),
	),
});

describe.each([
	[
		"claude-sol.v9.flow.json",
		"claude-sol.v10.flow.json",
		["verifyRetry", "raiseBudget"],
		"building",
	],
	["ops.v5.flow.json", "ops.v6.flow.json", ["raiseBudget"], "working"],
])("flows-proposed/%s -> %s", (before, next, added, round) => {
	it("is accepted by flow validate", async () => {
		const cli = fresh({ "/work/flow.json": text(next) });
		const json = await cli.json(validate, ctx);

		expect(json.body).toMatchObject({ valid: true });
	});

	it("only adds its actions to needs_human", () => {
		const spec = parsed(next);

		expect(without(spec, added)).toEqual(parsed(before));
		expect(spec.stages.needs_human?.actions).toEqual(
			expect.arrayContaining(added),
		);
	});

	it("raises the budget into a new builder round", () => {
		expect(parsed(next).effects.raiseBudget).toMatchObject({
			block: "raiseBudget",
			params: { stage: round },
		});
	});
});

describe("flows-proposed/claude-sol.v10.flow.json", () => {
	it("runs the checks again with verifyRetry", () => {
		expect(
			parsed("claude-sol.v10.flow.json").effects.verifyRetry,
		).toMatchObject({ block: "goto", params: { stage: "verifying" } });
	});
});
