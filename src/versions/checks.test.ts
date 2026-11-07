import { describe, expect, it } from "vitest";
import {
	DEPLOY_GOTO_SPEC,
	DEPLOY_MERGE_SPEC,
	LABEL_SPEC,
	NO_TODO_SPEC,
	RETARGET_SPEC,
	SECURITY_SPEC,
	V1_SPEC,
} from "../../test/fixtures/version-specs.js";
import { BlockKind } from "../blocks/index.js";
import { type FlowSpec, KANBAN_SPEC } from "../spec/index.js";
import { goto } from "../spec/test-spec.js";
import { applyIssues } from "./checks.js";
import { applyWarnings } from "./warnings.js";

const copy = (): FlowSpec => structuredClone(KANBAN_SPEC);

const withEffect = (name: string, effect: FlowSpec["effects"][string]) => {
	const spec = copy();
	spec.stages.review?.actions.push(name);
	spec.effects[name] = effect;

	return spec;
};

const merged = {
	block: BlockKind.Merge,
	params: { done: "done", reverify: "verifying" },
	label: "Ship",
};

describe("applyIssues", () => {
	it("passes a KANBAN copy and the fixtures that only drop, relabel or add", () => {
		for (const spec of [
			copy(),
			LABEL_SPEC,
			NO_TODO_SPEC,
			V1_SPEC,
			SECURITY_SPEC,
		]) {
			expect(applyIssues([KANBAN_SPEC], spec)).toEqual([]);
		}

		expect(
			applyIssues(
				[KANBAN_SPEC],
				withEffect("ship", { ...goto("done"), label: "Ship" }),
			),
		).toEqual([]);
	});

	it("refuses an engine name", () => {
		expect(
			applyIssues(
				[KANBAN_SPEC],
				withEffect("repin", { ...goto("done"), label: "R" }),
			),
		).toEqual(["effects.repin: the name is reserved for the engine"]);
	});

	it("refuses changed options of a registered name, also across projects", () => {
		expect(
			applyIssues([KANBAN_SPEC, DEPLOY_GOTO_SPEC], DEPLOY_MERGE_SPEC),
		).toEqual([
			"effects.deploy: limit, group or retries differ from the registered effect",
		]);
		expect(
			applyIssues(
				[KANBAN_SPEC],
				withEffect("merge", { ...goto("done"), label: "M" }),
			),
		).toEqual([
			"effects.merge: limit, group or retries differ from the registered effect",
		]);
	});

	it("refuses a new limited effect", () => {
		expect(applyIssues([KANBAN_SPEC], withEffect("ship", merged))).toEqual([
			"effects.ship: a new effect may not have a limit, group or retries; they are fixed when the core starts",
		]);
	});

	it("refuses an onEnter that would become enter over an onEnter with options", () => {
		const spec = copy();
		spec.stages.merging = { actions: ["cancel"] };

		expect(applyIssues([KANBAN_SPEC], spec)).toEqual([
			"stages.merging.onEnter: differs from another version, and merge has a limit, group or retries",
		]);
	});

	it("requires backlog and needs_human, and no onEnter on needs_human", () => {
		const spec = copy();
		delete spec.stages.backlog;
		spec.stages.needs_human = { onEnter: "plan", actions: [] };

		expect(applyIssues([KANBAN_SPEC], spec)).toEqual([
			"stages: backlog stage is required",
			"stages.needs_human.onEnter: needs_human may not have one",
		]);

		delete spec.stages.needs_human;
		expect(applyIssues([KANBAN_SPEC], spec)).toContain(
			"stages: needs_human stage is required",
		);
	});
});

describe("applyWarnings", () => {
	it("names each stage outside the built-in stages", () => {
		expect(applyWarnings(KANBAN_SPEC)).toEqual([]);
		expect(applyWarnings(SECURITY_SPEC)).toHaveLength(1);
		expect(applyWarnings(RETARGET_SPEC)).toEqual([
			"stages.security: not a built-in stage; the CLI task list and set status know only built-in stages, and new tasks start in backlog or todo",
		]);
	});
});
