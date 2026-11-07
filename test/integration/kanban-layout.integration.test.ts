import { describe, expect, it } from "vitest";
import { rowStageOf } from "../../src/board/detail-stage.js";
import { layoutOf } from "../../src/board/layout.js";
import { DragRule } from "../../src/board/ui.js";
import { StageName } from "../../src/flow/index.js";
import { KANBAN_SPEC } from "../../src/spec/index.js";
import {
	canDragIn,
	groupByStage,
	humanMoveIn,
	moveRefusalIn,
	shownLayout,
} from "../../src/ui/index.js";
import type { Pinned } from "../../src/versions/index.js";
import { boardRow } from "../fixtures/board-row.js";
import {
	FROZEN_DROPS,
	FROZEN_ORDER,
	FROZEN_REFUSALS,
	frozenColumns,
	ORDER_ROWS,
} from "../fixtures/kanban-frozen/index.js";

const STAGES = Object.values(StageName);
const BUILT_IN: Pinned = {
	ok: true,
	pin: null,
	version: null,
	spec: KANBAN_SPEC,
};
const rows = ORDER_ROWS.map((row) =>
	boardRow(row.key, row.stage, row.createdAt, row.number),
);
const shown = shownLayout(layoutOf(KANBAN_SPEC), rows, DragRule.Free);

// The kanban board as the app renders it, against today's literals.
describe("kanban board layout", () => {
	it("renders today's columns and groups cards in today's order", () => {
		expect(shown.columns).toEqual(frozenColumns());
		expect(
			groupByStage(shown, rows).map((group) => [
				group.column.stage,
				group.rows.map((row) => row.key),
			]),
		).toEqual(FROZEN_ORDER);
	});

	it.each(STAGES)("drags and drops from %s as today", (from) => {
		const row = rowStageOf(BUILT_IN, from);

		expect(row.actions.some((action) => action.target !== undefined)).toBe(
			false,
		);
		expect(row.hiddenEffects).toEqual([]);
		expect(
			STAGES.filter((to) => humanMoveIn(shown, from, to, row) !== null),
		).toEqual(FROZEN_DROPS[from]);

		for (const to of STAGES) {
			expect(moveRefusalIn(shown, from, to, row)).toBe(
				FROZEN_REFUSALS[`${from}>${to}`] ?? null,
			);
		}
	});

	it("lets every card but a merging one be dragged", () => {
		expect(
			STAGES.filter((stage) => !canDragIn(shown, stage, { locked: false })),
		).toEqual(
			frozenColumns()
				.filter((column) => column.drag === DragRule.Locked)
				.map((column) => column.stage),
		);
	});
});
