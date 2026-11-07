import { describe, expect, it } from "vitest";
import { kanban } from "../../test/fixtures/spec-helpers.js";
import {
	BOARD_SPEC,
	FACES_SPEC,
	RETARGET_SPEC,
} from "../../test/fixtures/version-specs.js";
import { KANBAN_SPEC } from "../spec/index.js";
import type { Pinned } from "../versions/index.js";
import { BUTTON_EFFECTS } from "./button-effects.js";
import { hiddenEffects } from "./hidden-effects.js";

const pinnedTo = (spec: typeof KANBAN_SPEC): Pinned => ({
	ok: true,
	pin: 1,
	version: 1,
	spec,
});
const UNREADABLE: Pinned = { ok: false, reason: "broken" };
const CONTROL_EFFECTS = [...new Set(Object.values(BUTTON_EFFECTS).flat())];

// KANBAN without review's approve, and with rework (Request changes) offered in needs_human too.
const CHANGED = (() => {
	const spec = kanban();
	const review = spec.stages.review?.actions ?? [];
	const needsHuman = spec.stages.needs_human?.actions ?? [];

	return {
		...spec,
		stages: {
			...spec.stages,
			review: { actions: review.filter((effect) => effect !== "approve") },
			needs_human: { actions: [...needsHuman, "rework"] },
		},
	};
})();

describe("hiddenEffects", () => {
	it("hides nothing on any kanban stage, or for a changed label or tone", () => {
		for (const stageId of Object.keys(KANBAN_SPEC.stages)) {
			expect(hiddenEffects(pinnedTo(KANBAN_SPEC), stageId)).toEqual([]);
			expect(hiddenEffects(pinnedTo(FACES_SPEC), stageId)).toEqual([]);
		}
	});

	it("hides a removed or changed kanban effect", () => {
		expect(hiddenEffects(pinnedTo(CHANGED), "review")).toEqual(["approve"]);
		expect(hiddenEffects(pinnedTo(RETARGET_SPEC), "backlog")).toEqual(["plan"]);
	});

	it("hides an effect the pin newly lists on a kanban stage", () => {
		expect(hiddenEffects(pinnedTo(CHANGED), "needs_human")).toEqual(["rework"]);
		expect(hiddenEffects(pinnedTo(BOARD_SPEC), "backlog")).toEqual([
			"toSecurity",
		]);
	});

	it("hides every kanban effect of the stage when the pin is unreadable", () => {
		expect(hiddenEffects(UNREADABLE, "review")).toEqual(
			KANBAN_SPEC.stages.review?.actions,
		);
	});

	it("hides every control's effect on a stage kanban lacks", () => {
		expect(hiddenEffects(pinnedTo(BOARD_SPEC), "security")).toEqual(
			CONTROL_EFFECTS,
		);
		expect(hiddenEffects(UNREADABLE, "security")).toEqual(CONTROL_EFFECTS);
	});
});
