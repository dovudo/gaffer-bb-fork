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
			["planning", "Planning"],
			["working", "Working"],
			["checking", "Checking"],
			["waiting", "Waiting"],
			["needsYou", "Needs you"],
			["goals", "Goals"],
			["review", "Review"],
			["pr", "PR / merge"],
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

	it("holds what cannot move without the owner under Needs you, finished results under Review, and splits the machine stages by what gaffer does", () => {
		expect(stagesOf("needsYou")).toEqual(["checking", "needs_human"]);
		expect(stagesOf("review")).toEqual(["check", "plan_review", "review"]);
		expect(stagesOf("planning")).toEqual(["planning"]);
		expect(stagesOf("working")).toEqual([
			"building",
			"claiming",
			"hermes_working",
			"preparing",
			"working",
		]);
		expect(stagesOf("checking")).toEqual([
			"ai_review",
			"approval",
			"evaluating",
			"verifying",
		]);
		expect(stagesOf("pr")).toEqual(["merging", "pr_open", "pr_opening"]);
		expect(stagesOf("waiting")).toEqual(["waiting"]);
		expect(stagesOf("goals")).toEqual(["epic"]);
	});

	it("draws nine lanes on an empty board, Needs you first, without Planning, Waiting and Goals", () => {
		expect(boardLanes(lanes).map((lane) => lane.id)).toEqual([
			"needsYou",
			"backlog",
			"start",
			"working",
			"checking",
			"review",
			"pr",
			"done",
			"canceled",
		]);
	});
});
