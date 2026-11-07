import { describe, expect, it } from "vitest";
import { frozenMove } from "../../test/fixtures/kanban-frozen/index.js";
import { kanban } from "../../test/fixtures/spec-helpers.js";
import {
	BOARD_SPEC,
	RETARGET_SPEC,
	SECURITY_SPEC,
} from "../../test/fixtures/version-specs.js";
import { StageName } from "../flow/index.js";
import { type FlowSpec, KANBAN_SPEC } from "../spec/index.js";
import { moveEffect } from "./move-effect.js";

const STAGES = Object.values(StageName);

// KANBAN where review's rework goes back to claiming instead of building.
const REWORK_SPEC: FlowSpec = ((): FlowSpec => {
	const spec = kanban();
	const rework = spec.effects.rework;

	return rework
		? {
				...spec,
				effects: {
					...spec.effects,
					rework: { ...rework, params: { stage: "claiming" } },
				},
			}
		: spec;
})();

describe("moveEffect", () => {
	it("equals today's table for all 100 kanban pairs", () => {
		for (const from of STAGES) {
			for (const target of STAGES) {
				expect(moveEffect(KANBAN_SPEC, null, from, target)).toEqual(
					frozenMove(from, target),
				);
			}
		}
	});

	it("refuses a target the spec has no stage for (step 1)", () => {
		expect(moveEffect(KANBAN_SPEC, null, "backlog", "security")).toEqual({
			ok: false,
			message: "Gaffer: security is not a stage in flow version built-in",
		});
		expect(moveEffect(SECURITY_SPEC, 2, "backlog", "constructor")).toEqual({
			ok: false,
			message: "Gaffer: constructor is not a stage in flow version 2",
		});
	});

	it("runs a spec action whose target is the stage (step 3)", () => {
		expect(moveEffect(BOARD_SPEC, 1, "backlog", "security")).toEqual({
			ok: true,
			effect: "toSecurity",
		});
		expect(moveEffect(BOARD_SPEC, 1, "security", "backlog")).toEqual({
			ok: true,
			effect: "toBacklog",
		});
		expect(moveEffect(RETARGET_SPEC, 1, "backlog", "security")).toEqual({
			ok: true,
			effect: "plan",
		});
	});

	it("refuses a listed kanban move whose effect changed (step 4)", () => {
		expect(moveEffect(RETARGET_SPEC, 1, "backlog", "todo")).toEqual({
			ok: false,
			message:
				"Gaffer: backlog → todo is not a board move in flow version 1; use the task's actions",
		});
		// A changed rework has no target of its own, so step 3 does not use it either.
		expect(moveEffect(REWORK_SPEC, 3, "review", "building")).toEqual({
			ok: false,
			message:
				"Gaffer: review → building is not a board move in flow version 3; use the task's actions",
		});
	});

	it("refuses anything else, naming the stage's actions (step 5)", () => {
		expect(moveEffect(BOARD_SPEC, 1, "security", "todo")).toEqual({
			ok: false,
			message:
				"Gaffer: security → todo is not allowed; use Back to backlog or Redo or Cancel",
		});
		expect(moveEffect(BOARD_SPEC, 1, "merging", "security")).toEqual({
			ok: false,
			message: "Gaffer: merging → security is not allowed",
		});
	});
});
