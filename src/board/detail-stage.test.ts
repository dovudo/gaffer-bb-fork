import { describe, expect, it } from "vitest";
import { BOARD_SPEC } from "../../test/fixtures/version-specs.js";
import { DragRule, KANBAN_SPEC } from "../spec/index.js";
import type { Pinned } from "../versions/index.js";
import { detailStageOf, rowStageOf } from "./detail-stage.js";

const BUILT_IN: Pinned = {
	ok: true,
	pin: null,
	version: null,
	spec: KANBAN_SPEC,
};
const BOARD: Pinned = { ok: true, pin: 2, version: 1, spec: BOARD_SPEC };
const UNREADABLE: Pinned = { ok: false, reason: "broken" };

describe("stage fields", () => {
	it("give a kanban row its actions and hide nothing", () => {
		const row = rowStageOf(BUILT_IN, "needs_human");

		expect(row.stage).toBe("needs_human");
		expect(row.actions.map((action) => action.effect)).toEqual(
			KANBAN_SPEC.stages.needs_human?.actions,
		);
		expect(row.hiddenEffects).toEqual([]);
	});

	it("give a detail its pinned column's title, icon and drag rule", () => {
		expect(detailStageOf(BUILT_IN, "merging")).toMatchObject({
			stageTitle: "Merging",
			stageIcon: "git-merge",
			stageDrag: DragRule.Locked,
		});
		expect(detailStageOf(BOARD, "security")).toMatchObject({
			stage: "security",
			stageTitle: "Security",
			stageIcon: "shield",
			stageDrag: DragRule.Free,
		});
	});

	it("fall back to the kanban column, then to the stage id", () => {
		expect(detailStageOf(UNREADABLE, "review")).toEqual({
			stage: "review",
			stageTitle: "Human review",
			stageIcon: "eye",
			stageDrag: DragRule.Stop,
			actions: [],
			hiddenEffects: KANBAN_SPEC.stages.review?.actions,
		});
		expect(detailStageOf(UNREADABLE, "security")).toMatchObject({
			stageTitle: "security",
			stageIcon: "",
			stageDrag: DragRule.Free,
			actions: [],
		});
	});
});
