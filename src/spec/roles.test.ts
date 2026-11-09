import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KANBAN_SPEC } from "./kanban.js";
import { parseFlowSpec } from "./parse.js";
import { rolesOf, rolesUnder } from "./roles.js";
import { minimalSpec } from "./test-spec.js";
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

describe("stage roles of the built-in flows (ADR 0048)", () => {
	it("kanban: building builds, review and needs_human call for a person", () => {
		expect(stagesWith(KANBAN_SPEC, "builder")).toEqual(["building"]);
		expect(stagesWith(KANBAN_SPEC, "attention")).toEqual([
			"review",
			"needs_human",
		]);
	});

	it("claude-sol v5: the same plus pr_open and plan_review, nothing else", () => {
		const spec = flow("claude-sol.v5.flow.json");

		expect(stagesWith(spec, "builder")).toEqual(["building"]);
		expect(stagesWith(spec, "attention")).toEqual([
			"review",
			"needs_human",
			"pr_open",
			"plan_review",
		]);
	});

	it.each(["ops.flow.json", "ops.v2.flow.json"])(
		"%s: working builds, check and needs_human call for a person",
		(name) => {
			const spec = flow(name);

			expect(stagesWith(spec, "builder")).toEqual(["working"]);
			expect(stagesWith(spec, "attention")).toEqual(["check", "needs_human"]);
			expect(rolesOf(spec, "preparing")).toEqual({
				builder: false,
				attention: false,
			});
		},
	);

	it("ops.v2 says it outright, and the derived roles of ops v1 agree", () => {
		const v2 = flow("ops.v2.flow.json");

		expect(v2.stages.check?.attention).toBe(true);
		expect(v2.stages.needs_human?.attention).toBe(true);
		expect(flow("ops.flow.json").stages.check?.attention).toBeUndefined();
	});
});

describe("rolesOf", () => {
	it("has no role for a stage the spec lacks", () => {
		expect(rolesOf(minimalSpec(), "nowhere")).toEqual({
			builder: false,
			attention: false,
		});
	});

	it("needs_human always calls for a person unless the spec says otherwise", () => {
		expect(rolesOf(minimalSpec(), "needs_human").attention).toBe(true);

		const quiet: FlowSpec = {
			...minimalSpec(),
			stages: {
				...minimalSpec().stages,
				needs_human: { actions: [], attention: false },
			},
		};

		expect(rolesOf(quiet, "needs_human").attention).toBe(false);
	});

	it("an explicit attention marks a stage with only goto actions", () => {
		const spec: FlowSpec = {
			...minimalSpec(),
			stages: {
				...minimalSpec().stages,
				todo: { actions: ["go"], attention: true },
			},
		};

		expect(rolesOf(minimalSpec(), "todo").attention).toBe(false);
		expect(rolesOf(spec, "todo").attention).toBe(true);
	});

	it("an explicit false beats the actions that would call for a person", () => {
		const spec = flow("claude-sol.v5.flow.json");
		const silent: FlowSpec = {
			...spec,
			stages: {
				...spec.stages,
				review: {
					...spec.stages.review,
					actions: ["approve"],
					attention: false,
				},
			},
		};

		expect(rolesOf(spec, "review").attention).toBe(true);
		expect(rolesOf(silent, "review").attention).toBe(false);
	});

	it("a stage is a builder's by its onEnter block, not by its name", () => {
		const spec = flow("ops.v2.flow.json");
		const renamed: FlowSpec = {
			...spec,
			stages: {
				...spec.stages,
				building: spec.stages.working ?? { actions: [] },
			},
		};

		expect(rolesOf(renamed, "building").builder).toBe(true);
		expect(rolesOf(KANBAN_SPEC, "verifying").builder).toBe(false);
		expect(rolesOf(KANBAN_SPEC, "claiming").builder).toBe(false);
	});
});

describe("rolesUnder", () => {
	it("reads a readable pin and falls back to the built-in spec for an unreadable one", () => {
		const ops = flow("ops.v2.flow.json");

		expect(rolesUnder({ ok: true, spec: ops }, "check").attention).toBe(true);
		expect(rolesUnder({ ok: false }, "review").attention).toBe(true);
		expect(rolesUnder({ ok: false }, "check").attention).toBe(false);
	});
});
