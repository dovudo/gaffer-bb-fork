import { describe, expect, it } from "vitest";
import { layoutOf } from "../board/layout.js";
import { DragRule } from "../board/ui.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { stripTargets } from "./drop-strip.js";
import { boardLanes, groupByLane } from "./lanes.js";
import { shownLayout } from "./layout-group.js";

const layout = shownLayout(layoutOf(KANBAN_SPEC), [], DragRule.Free);
const lanes = boardLanes(groupByLane(layout, []));
const row = (...targets: string[]) => ({
	actions: targets.map((target) => ({ target })),
	hiddenEffects: [],
	missingStages: [],
});
const summary = (from: string, drag = row()) =>
	stripTargets(layout, lanes, from, drag).map((target) => ({
		lane: target.lane.id,
		enabled: target.enabled,
		refusal: target.refusal,
	}));

describe("stripTargets", () => {
	it("offers Done and Canceled in board order, and takes a backlog card into Canceled only", () => {
		expect(summary("todo")).toEqual([
			{
				lane: "done",
				enabled: false,
				refusal:
					"Done is reached only by merging; gaffer moves the task there.",
			},
			{ lane: "canceled", enabled: true, refusal: null },
		]);
	});

	it("enables nothing for a card already in Canceled, without a refusal for its own lane", () => {
		expect(
			summary("canceled").find((target) => target.lane === "canceled"),
		).toEqual({ lane: "canceled", enabled: false, refusal: null });
	});

	it("refuses every target for a mirrored Hermes task", () => {
		const hermes = { ...row("canceled"), hermesCard: true };

		expect(summary("todo", hermes).map((target) => target.enabled)).toEqual([
			false,
			false,
		]);
	});

	it("leaves out the lanes the board does not show", () => {
		const shown = lanes.filter((lane) => lane.id !== "done");

		expect(
			stripTargets(layout, shown, "todo", row()).map(
				(target) => target.lane.id,
			),
		).toEqual(["canceled"]);
	});
});
