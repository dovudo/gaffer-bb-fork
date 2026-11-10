import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { StageName } from "../flow/index.js";
import { actionTarget, type FlowSpec } from "../spec/index.js";

// A stage that starts an effect on entering must let a person out of it: an effect that threw leaves the
// task there with nothing running, and the core never starts it again (ADR 0013).
const validate = ["flow", "validate", "flow.json"];
const ctx = { cwd: "/work" };
const fresh = versionedClis();
const read = (name: string): FlowSpec =>
	JSON.parse(
		readFileSync(
			new URL(`../../flows-proposed/${name}`, import.meta.url),
			"utf8",
		),
	);
const fileOf = (spec: unknown) => ({ "/work/flow.json": JSON.stringify(spec) });
const LEAVES: string[] = [StageName.NeedsHuman, StageName.Review];

describe.each([
	"claude-sol.v6.flow.json",
	"claude-sol.v7.flow.json",
	"claude-sol.v8.flow.json",
	"ops.v2.flow.json",
	"ops.v3.flow.json",
	"ops.v4.flow.json",
])("flows-proposed/%s", (name) => {
	const spec = read(name);
	const guarded = Object.entries(spec.stages).filter(
		([, stage]) => stage.onEnter,
	);

	it("is accepted by flow validate", async () => {
		const cli = fresh(fileOf(spec));
		const json = await cli.json(validate, ctx);

		expect(json.body).toMatchObject({ valid: true });
	});

	it("has stages that start an effect", () => {
		expect(guarded.length).toBeGreaterThan(1);
	});

	it.each(guarded)("%s: a person can cancel and hand it over", (id, stage) => {
		const targets = stage.actions.map((action) => actionTarget(spec, action));

		expect(targets, `${id} cancels`).toContain(StageName.Canceled);
		expect(
			targets.some((target) => target && LEAVES.includes(target)),
			`${id} hands over`,
		).toBe(true);
	});
});

describe("flows-proposed/claude-sol.v6.flow.json", () => {
	const { stages, effects } = read("claude-sol.v6.flow.json");

	it("lets a person retry what each failing stage did", () => {
		expect(stages.ai_review?.actions).toEqual(
			expect.arrayContaining(["aiRetry", "stop", "cancel"]),
		);
		expect(stages.approval?.actions).toContain("gateRetry");
		expect(stages.pr_opening?.actions).toContain("prRetry");
		expect(stages.merging?.actions).toContain("mergeRetry");
		expect(actionTarget(read("claude-sol.v6.flow.json"), "aiRetry")).toBe(
			"ai_review",
		);
		expect(effects.aiRetry?.block).toBe("stopThen");
		expect(effects.toReview?.block).toBe("stopThen");
	});

	it("keeps the v5 routes", () => {
		const v5 = read("claude-sol.v5.flow.json");

		expect(Object.keys(stages)).toEqual(Object.keys(v5.stages));
		expect(effects.aiReview).toEqual(v5.effects.aiReview);
		expect(effects.merge).toEqual(v5.effects.merge);
		expect(stages.needs_human).toEqual(v5.stages.needs_human);
	});
});
