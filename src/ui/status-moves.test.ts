import { describe, expect, it } from "vitest";
import { type BoardLayout, ColumnRole, DragRule } from "../board/ui.js";
import { statusMoves } from "./status-moves.js";

const column = (stage: string, drag = DragRule.Free, drop = true) => ({
	stage,
	title: stage,
	icon: "",
	drag,
	drop,
	role: ColumnRole.Machine,
});
const layout: BoardLayout = {
	columns: [
		column("backlog"),
		column("todo"),
		column("building", DragRule.Locked, false),
		column("canceled"),
	],
	fallback: [],
};
const row = { actions: [], hiddenEffects: [], missingStages: [] };

describe("statusMoves", () => {
	it("offers the drop columns a kanban move reaches", () => {
		expect(statusMoves(layout, "backlog", row).map((c) => c.stage)).toEqual([
			"todo",
			"canceled",
		]);
	});

	it("offers nothing while gaffer drives the stage", () => {
		expect(statusMoves(layout, "building", row)).toEqual([]);
	});

	it("offers nothing while the layout loads", () => {
		expect(statusMoves(null, "backlog", row)).toEqual([]);
	});

	it("honours hidden effects", () => {
		const hidden = { ...row, hiddenEffects: ["cancel"] };

		expect(statusMoves(layout, "backlog", hidden).map((c) => c.stage)).toEqual([
			"todo",
		]);
	});
});
