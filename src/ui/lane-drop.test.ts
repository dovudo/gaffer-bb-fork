import { describe, expect, it } from "vitest";
import { proposedFlows } from "../../test/fixtures/proposed-flows.js";
import { layoutOf } from "../board/layout.js";
import { DragRule } from "../board/ui.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { HERMES_MOVES } from "./hermes-moves.js";
import { laneMoveIn } from "./lane-drop.js";
import { laneRefusalIn } from "./lane-refusal.js";
import { groupByLane } from "./lanes.js";
import { shownLayout } from "./layout-group.js";
import { statusMoves } from "./status-moves.js";
import { MERGING_REFUSAL } from "./stop.js";

const layout = shownLayout(layoutOf(KANBAN_SPEC), [], DragRule.Free);
const groups = groupByLane(layout, []);
const lane = (id: string) => {
	const found = groups.find((group) => group.id === id);

	if (!found) {
		throw new Error(id);
	}

	return found;
};
const row = (...targets: string[]) => ({
	actions: targets.map((target) => ({ target })),
	hiddenEffects: [],
	missingStages: [],
});

describe("laneMoveIn", () => {
	it("moves a drop into a one-stage lane the way the column did", () => {
		expect(laneMoveIn(layout, lane("backlog"), "todo", row())).toEqual({
			stage: "backlog",
		});
		expect(laneMoveIn(layout, lane("canceled"), "todo", row())).toEqual({
			stage: "canceled",
		});
	});

	it("picks the only stage of a many-stage lane that takes the card", () => {
		const two = row("review");

		expect(laneMoveIn(layout, lane("needsYou"), "building", two)).toEqual({
			stage: "review",
		});
	});

	it("refuses when two stages of the lane take the card, and when none does", () => {
		expect(
			laneMoveIn(
				layout,
				lane("needsYou"),
				"building",
				row("review", "needs_human"),
			),
		).toBeNull();
		expect(laneMoveIn(layout, lane("needsYou"), "todo", row())).toBeNull();
	});

	it("never takes a drop into Working or from the card's own lane", () => {
		expect(
			laneMoveIn(layout, lane("working"), "todo", row("building")),
		).toBeNull();
		expect(
			laneMoveIn(layout, lane("needsYou"), "review", row("needs_human")),
		).toBeNull();
	});
});

describe("lanes gaffer drives", () => {
	it("take no drop: Checking and PR / merge refuse a card an action would send there", () => {
		expect(
			laneMoveIn(layout, lane("checking"), "todo", row("verifying")),
		).toBeNull();
		expect(laneMoveIn(layout, lane("pr"), "review", row("merging"))).toBeNull();
		expect(
			laneRefusalIn(layout, groups, lane("checking"), "todo", row("verifying")),
		).toContain("Checking is driven by gaffer");
	});
});

describe("laneRefusalIn", () => {
	it("is silent for an accepted drop and for the card's own lane", () => {
		expect(
			laneRefusalIn(layout, groups, lane("backlog"), "todo", row()),
		).toBeNull();
		expect(
			laneRefusalIn(layout, groups, lane("working"), "building", row()),
		).toBeNull();
	});

	it("keeps the existing texts and names the lanes that take the card", () => {
		expect(laneRefusalIn(layout, groups, lane("done"), "todo", row())).toBe(
			"Done is reached only by merging; gaffer moves the task there.",
		);
		expect(laneRefusalIn(layout, groups, lane("needsYou"), "todo", row())).toBe(
			"Gaffer flags tasks that need a person; you cannot drop one here.",
		);
		expect(laneRefusalIn(layout, groups, lane("working"), "todo", row())).toBe(
			"Working is driven by gaffer; drop into Backlog or Canceled.",
		);
		expect(
			laneRefusalIn(layout, groups, lane("backlog"), "merging", row()),
		).toBe(MERGING_REFUSAL);
	});

	it("says so when several stages take the card", () => {
		expect(
			laneRefusalIn(
				layout,
				groups,
				lane("needsYou"),
				"todo",
				row("review", "needs_human"),
			),
		).toContain("holds several stages");
	});

	it("resolves a lane of the real ops flow by its own actions", () => {
		const ops = shownLayout(
			layoutOf(proposedFlows()["ops.v4"] ?? KANBAN_SPEC),
			[],
			DragRule.Free,
		);
		const opsGroups = groupByLane(ops, []);
		const needs = opsGroups.find((group) => group.id === "needsYou");

		expect(
			needs && laneMoveIn(ops, needs, "working", row("needs_human")),
		).toEqual({
			stage: "needs_human",
		});
		expect(needs && laneMoveIn(ops, needs, "working", row("check"))).toEqual({
			stage: "check",
		});
	});
});

describe("a mirrored Hermes task", () => {
	it("is taken by no lane, and every other lane says why in plain words", () => {
		const hermes = { ...row("backlog", "canceled"), hermesCard: true };

		expect(
			laneMoveIn(layout, lane("backlog"), "needs_human", hermes),
		).toBeNull();
		expect(laneMoveIn(layout, lane("canceled"), "todo", hermes)).toBeNull();
		expect(
			laneRefusalIn(layout, groups, lane("canceled"), "needs_human", hermes),
		).toBe(HERMES_MOVES);
		expect(
			laneRefusalIn(layout, groups, lane("needsYou"), "needs_human", hermes),
		).toBeNull();
		expect(statusMoves(layout, "needs_human", hermes)).toEqual([]);
		expect(statusMoves(layout, "needs_human", row("backlog"))).not.toEqual([]);
	});
});
