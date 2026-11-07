import { describe, expect, it } from "vitest";
import { FROZEN_MOVE_EFFECTS } from "../../test/fixtures/kanban-frozen/index.js";
import {
	BOARD_SPEC,
	FACES_SPEC,
	RETARGET_SPEC,
} from "../../test/fixtures/version-specs.js";
import { EffectName, StageName } from "../flow/index.js";
import { KANBAN_SPEC, parseFlowSpec } from "../spec/index.js";
import { builtIn, kanbanRouted, sameAsKanban } from "./move-guard.js";

const storedCopy = () => {
	const parsed = parseFlowSpec(JSON.parse(JSON.stringify(KANBAN_SPEC)));

	if ("issues" in parsed) {
		throw new Error(parsed.issues.join("; "));
	}

	return parsed.spec;
};

describe("kanbanRouted", () => {
	it("routes every board move of a stored KANBAN copy", () => {
		const spec = storedCopy();
		const stages = Object.values(StageName);

		for (const from of stages) {
			for (const effect of Object.values(FROZEN_MOVE_EFFECTS[from])) {
				expect(kanbanRouted(spec, from, effect)).toBe(true);
			}
		}
	});

	it("leaves an effect the stage does not list to the gate", () => {
		expect(kanbanRouted(KANBAN_SPEC, StageName.Backlog, "approve")).toBe(true);
		expect(kanbanRouted(KANBAN_SPEC, "missing", "plan")).toBe(true);
	});

	it("refuses a listed effect that does something else than the built-in", () => {
		expect(kanbanRouted(RETARGET_SPEC, StageName.Backlog, "plan")).toBe(false);
		expect(kanbanRouted(RETARGET_SPEC, StageName.Backlog, "start")).toBe(true);
	});
});

describe("builtIn", () => {
	it("holds for every kanban action of a stored KANBAN copy", () => {
		const spec = storedCopy();

		for (const [stageId, stage] of Object.entries(KANBAN_SPEC.stages)) {
			for (const effect of stage.actions) {
				expect(builtIn(spec, stageId, effect)).toBe(true);
			}
		}
	});

	it("ignores labels and tones, not params", () => {
		expect(sameAsKanban(FACES_SPEC, EffectName.Approve)).toBe(true);
		expect(builtIn(FACES_SPEC, StageName.Review, EffectName.Approve)).toBe(
			true,
		);
		expect(sameAsKanban(RETARGET_SPEC, EffectName.Plan)).toBe(false);
		expect(builtIn(RETARGET_SPEC, StageName.Backlog, EffectName.Plan)).toBe(
			false,
		);
	});

	it("is false for a spec-only action and outside KANBAN's stages", () => {
		expect(builtIn(BOARD_SPEC, StageName.Backlog, "toSecurity")).toBe(false);
		expect(builtIn(BOARD_SPEC, "security", EffectName.Cancel)).toBe(false);
		expect(builtIn(KANBAN_SPEC, StageName.Todo, EffectName.Approve)).toBe(
			false,
		);
	});
});
