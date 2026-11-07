import { describe, expect, it } from "vitest";
import { BlockKind } from "../../src/blocks/index.js";
import { EffectName } from "../../src/flow/index.js";
import { KANBAN_SPEC, parseFlowSpec } from "../../src/spec/index.js";
import * as specs from "../fixtures/version-specs.js";

const {
	BACKLOG_WORK_SPEC,
	LABEL_SPEC,
	NO_TODO_SPEC,
	RETARGET_SPEC,
	SOFT_CANCEL_SPEC,
	V1_SPEC,
} = specs;

describe("version spec fixtures", () => {
	it.each(Object.entries(specs))("%s passes parseFlowSpec", (_name, spec) => {
		expect(parseFlowSpec(JSON.parse(JSON.stringify(spec)))).toStrictEqual({
			spec,
		});
	});

	it("NO_TODO has no todo, and keeps needs_human as KANBAN has it", () => {
		expect(JSON.stringify(NO_TODO_SPEC)).not.toContain('"todo"');
		expect(NO_TODO_SPEC.stages.verifying?.actions).toEqual([
			EffectName.Backlog,
			EffectName.Cancel,
		]);
		expect(NO_TODO_SPEC.stages.needs_human).toEqual(
			KANBAN_SPEC.stages.needs_human,
		);
	});

	it("V1 welcomes in backlog without a stage, which KANBAN does not", () => {
		expect(V1_SPEC.stages.backlog?.onEnter).toBe("welcome");
		expect(KANBAN_SPEC.stages.backlog?.onEnter).toBeUndefined();
		expect(V1_SPEC.effects.welcome?.params).toEqual({
			body: "entered backlog",
		});
	});

	it("each fixture differs from KANBAN where it says", () => {
		expect(RETARGET_SPEC.effects.plan?.params).toEqual({ stage: "security" });
		expect({ ...LABEL_SPEC, name: "kanban" }).not.toEqual(KANBAN_SPEC);
		expect({
			...LABEL_SPEC,
			name: "kanban",
			effects: { ...LABEL_SPEC.effects, plan: KANBAN_SPEC.effects.plan },
		}).toEqual(KANBAN_SPEC);
		expect(BACKLOG_WORK_SPEC.stages.backlog?.onEnter).toBe(EffectName.Claim);
		expect(SOFT_CANCEL_SPEC.effects.cancel?.block).toBe(BlockKind.Goto);
	});

	it("names spec-only effects outside EffectName", () => {
		for (const name of ["triage", "secure", "welcome"]) {
			expect(Object.values<string>(EffectName)).not.toContain(name);
		}
	});
});
