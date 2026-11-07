import { describe, expect, it } from "vitest";
import { rowStageOf } from "../../src/board/detail-stage.js";
import { layoutOf } from "../../src/board/layout.js";
import { DragRule } from "../../src/board/ui.js";
import { moveEffect } from "../../src/engine/index.js";
import { type FlowSpec, KANBAN_SPEC } from "../../src/spec/index.js";
import { humanMoveIn, shownLayout } from "../../src/ui/index.js";
import type { Pinned } from "../../src/versions/index.js";
import { kanban } from "../fixtures/spec-helpers.js";
import {
	BOARD_SPEC,
	NO_TODO_SPEC,
	RETARGET_SPEC,
	SOFT_CANCEL_SPEC,
} from "../fixtures/version-specs.js";

// KANBAN where needs_human no longer offers cancel.
const NO_CANCEL: FlowSpec = ((): FlowSpec => {
	const spec = kanban();
	const actions = spec.stages.needs_human?.actions ?? [];

	return {
		...spec,
		stages: {
			...spec.stages,
			needs_human: { actions: actions.filter((name) => name !== "cancel") },
		},
	};
})();

// KANBAN whose review column also takes drops; no kanban move leads into review.
const REVIEW_DROP: FlowSpec = {
	...kanban(),
	columns: kanban().columns.map((column) =>
		column.stage === "review" ? { ...column, drop: true } : column,
	),
};

// Every drop the board offers a task pinned to `spec` over `shown`'s columns (by default its own) that the
// server's move translation refuses, as `from>to`.
const offeredButRefused = (spec: FlowSpec, shown: FlowSpec = spec) => {
	const pinned: Pinned = { ok: true, pin: 1, version: 1, spec };
	const layout = shownLayout(layoutOf(shown), [], DragRule.Free);
	const targets = layout.columns.map((column) => column.stage);

	return Object.keys(spec.stages).flatMap((from) =>
		targets
			.filter(
				(to) =>
					humanMoveIn(layout, from, to, rowStageOf(pinned, from)) !== null &&
					!moveEffect(spec, 1, from, to).ok,
			)
			.map((to) => `${from}>${to}`),
	);
};

// Kanban already offers a few drops the stage then refuses (done → backlog); a pinned spec adds none.
describe("board drops against server moves", () => {
	const KANBAN_GAPS = offeredButRefused(KANBAN_SPEC);

	it.each([
		["a retargeted plan", RETARGET_SPEC],
		["a removed cancel", NO_CANCEL],
		["a changed cancel", SOFT_CANCEL_SPEC],
		["a custom stage", BOARD_SPEC],
		["a drop column no move reaches", REVIEW_DROP],
	])("%s offers no drop the server refuses beyond kanban's", (_case, spec) => {
		expect(
			offeredButRefused(spec).filter((pair) => !KANBAN_GAPS.includes(pair)),
		).toEqual([]);
	});

	it("offers no drop into a kanban column the task's own pin lacks", () => {
		expect(
			offeredButRefused(NO_TODO_SPEC, KANBAN_SPEC).filter(
				(pair) => !KANBAN_GAPS.includes(pair),
			),
		).toEqual([]);
		expect(
			rowStageOf(
				{ ok: true, pin: 1, version: 1, spec: NO_TODO_SPEC },
				"needs_human",
			).missingStages,
		).toEqual(["todo"]);
	});

	it("still offers the custom stage's own moves", () => {
		const layout = shownLayout(layoutOf(BOARD_SPEC), [], DragRule.Free);
		const pinned: Pinned = { ok: true, pin: 1, version: 1, spec: BOARD_SPEC };

		expect(
			humanMoveIn(layout, "backlog", "security", rowStageOf(pinned, "backlog")),
		).toEqual({ stage: "security" });
		expect(
			humanMoveIn(
				layout,
				"security",
				"backlog",
				rowStageOf(pinned, "security"),
			),
		).toEqual({ stage: "backlog" });
	});
});
