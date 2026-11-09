import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { BlockKind } from "../blocks/index.js";
import { DECOMPOSE } from "../engine/goal.js";
import type { FlowSpec } from "../spec/index.js";

// The one flow that carries every new feature: PR delivery and auto-approve, the ask channel, and goal planning.
const validate = ["flow", "validate", "flow.json"];
const ctx = { cwd: "/work" };
const fresh = versionedClis();
const proposed: FlowSpec = JSON.parse(
	readFileSync(
		new URL("../../flows-proposed/claude-sol.v5.flow.json", import.meta.url),
		"utf8",
	),
);
const fileOf = (spec: unknown) => ({ "/work/flow.json": JSON.stringify(spec) });

describe("flows-proposed/claude-sol.v5.flow.json", () => {
	it("is accepted by flow validate", async () => {
		const cli = fresh(fileOf(proposed));
		const json = await cli.json(validate, ctx);

		expect(json.body).toMatchObject({ valid: true });
	});

	it("keeps `plan` in the backlog as the move to the queue, not the planner", () => {
		expect(proposed.effects.plan).toMatchObject({
			block: BlockKind.Goto,
			params: { stage: "todo" },
		});
		expect(proposed.stages.backlog?.actions).toContain(DECOMPOSE);
		expect(proposed.stages.planning?.onEnter).toBe("planGoal");
		expect(proposed.effects.planGoal?.block).toBe(BlockKind.Plan);
		expect(proposed.stages.backlog?.actions).not.toContain("planGoal");
	});

	it("carries the PR, ask and planning routes together", () => {
		const { stages, effects } = proposed;

		expect(effects.aiReview?.params.pass).toBe("approval");
		expect(effects.merge?.params.pr).toBe("pr_opening");
		expect(stages.building?.actions).toContain("ask");
		expect(stages.needs_human?.actions).toEqual(
			expect.arrayContaining(["answer", "replan", "prRetry"]),
		);
		expect(stages.plan_review?.actions).toEqual(
			expect.arrayContaining([
				"approvePlanStart",
				"approvePlan",
				"rewritePlan",
			]),
		);
	});

	it("has a column for every stage", () => {
		const columns = new Set(proposed.columns.map((column) => column.stage));

		expect(
			Object.keys(proposed.stages).filter((id) => !columns.has(id)),
		).toEqual([]);
	});
});
