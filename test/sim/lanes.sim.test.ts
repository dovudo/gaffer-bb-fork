import { describe, expect, it } from "vitest";
import { layoutOf } from "../../src/board/layout.js";
import { mergeLayouts } from "../../src/board/layout-merge.js";
import { KANBAN_SPEC } from "../../src/spec/index.js";
import { boardLanes, groupByLane } from "../../src/ui/index.js";
import { proposedFlows } from "../fixtures/proposed-flows.js";

// The "all projects" board of the live installation (builtin kanban, claude-sol v3..v8, ops v1..v4, planner):
// the layout merged from the real flows of flows-proposed/, grouped into lanes (ADR 0060).
const flows = { kanban: KANBAN_SPEC, ...proposedFlows() };
const layouts = Object.values(flows).map(layoutOf);
const merged = mergeLayouts(layouts);
const lanes = groupByLane(merged, []);
const stagesOf = (id: string) =>
	lanes
		.find((lane) => lane.id === id)
		?.columns.map((column) => column.stage)
		.sort();

describe("all projects lanes from the real flows", () => {
	it("has the lanes in order with their canonical titles", () => {
		expect(lanes.map((lane) => [lane.id, lane.title])).toEqual([
			["backlog", "Backlog"],
			["start", "To start"],
			["working", "Working"],
			["waiting", "Waiting"],
			["needsYou", "Needs you"],
			["goals", "Goals"],
			["done", "Done"],
			["canceled", "Canceled"],
		]);
	});

	it("puts every stage of every flow in exactly one lane", () => {
		const placed = lanes.flatMap((lane) =>
			lane.columns.map((column) => column.stage),
		);
		const everyStage = new Set(
			Object.values(flows).flatMap((spec) => Object.keys(spec.stages)),
		);

		expect(new Set(placed).size).toBe(placed.length);
		expect([...everyStage].filter((stage) => !placed.includes(stage))).toEqual(
			[],
		);
	});

	it("holds every attention stage under Needs you and every machine stage under Working", () => {
		expect(stagesOf("needsYou")).toEqual([
			"check",
			"needs_human",
			"plan_review",
			"pr_open",
			"review",
		]);
		expect(stagesOf("working")).toEqual([
			"ai_review",
			"approval",
			"building",
			"claiming",
			"evaluating",
			"merging",
			"planning",
			"pr_opening",
			"preparing",
			"verifying",
			"working",
		]);
		expect(stagesOf("waiting")).toEqual(["waiting"]);
		expect(stagesOf("goals")).toEqual(["epic"]);
	});

	it("draws six lanes on an empty board, without Waiting and Goals", () => {
		expect(boardLanes(lanes).map((lane) => lane.id)).toEqual([
			"backlog",
			"start",
			"working",
			"needsYou",
			"done",
			"canceled",
		]);
	});
});
