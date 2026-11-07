import { describe, expect, it } from "vitest";
import { KANBAN } from "../../src/blocks/index.js";
import { pinnedActions } from "../../src/engine/index.js";
import { EffectName, StageName } from "../../src/flow/index.js";
import {
	compositionOf,
	KANBAN_SPEC,
	labelIn,
	specActions,
	stagesOf,
} from "../../src/spec/index.js";
import {
	FROZEN_STAGES,
	frozenActions,
} from "../fixtures/kanban-frozen/index.js";

// The template is the board's only source of stages, labels and tones (ADR 0024); these pins hold it to
// today's flow, written as literals before the enums' tables were removed.
describe("KANBAN_SPEC against today's flow", () => {
	it("projects to today's stage rules, in the same order", () => {
		const stages = stagesOf(KANBAN_SPEC);

		expect(stages).toStrictEqual(FROZEN_STAGES);
		expect(Object.keys(stages)).toEqual(Object.keys(FROZEN_STAGES));
	});

	it("composes to KANBAN, in the same order", () => {
		const composition = compositionOf(KANBAN_SPEC);

		expect(composition).toStrictEqual(KANBAN);
		expect(Object.keys(composition)).toEqual(Object.keys(KANBAN));
	});

	it.each(Object.values(StageName))("gives %s today's actions", (stage) => {
		expect(specActions(KANBAN_SPEC, stage)).toEqual(frozenActions(stage));
		expect(
			pinnedActions(
				{ ok: true, pin: null, version: null, spec: KANBAN_SPEC },
				stage,
			),
		).toEqual(frozenActions(stage));
	});

	it("labels the entry effects as today", () => {
		const entries = [
			EffectName.Claim,
			EffectName.Build,
			EffectName.Verify,
			EffectName.Merge,
		];

		expect(entries.map((effect) => labelIn(KANBAN_SPEC, effect))).toEqual([
			"Claim",
			"Build",
			"Verify",
			"Merge",
		]);
	});

	it("sets no tone on an effect that is never an action", () => {
		const actions = new Set(
			Object.values(KANBAN_SPEC.stages).flatMap((stage) => stage.actions),
		);
		const toned = Object.entries(KANBAN_SPEC.effects).flatMap(
			([name, entry]) =>
				actions.has(name) || entry.tone === undefined ? [] : [name],
		);

		expect(toned).toEqual([]);
	});
});
