import { describe, expect, it } from "vitest";
import { boardRow } from "../../test/fixtures/board-row.js";
import { proposedFlows } from "../../test/fixtures/proposed-flows.js";
import { layoutOf } from "../board/layout.js";
import { mergeLayouts } from "../board/layout-merge.js";
import { ColumnRole } from "../board/ui.js";
import { type FlowSpec, KANBAN_SPEC } from "../spec/index.js";
import { LANES } from "./lane-table.js";
import { boardLanes, groupByLane, listLanes, stageChip } from "./lanes.js";

const flows: Record<string, FlowSpec> = {
	kanban: KANBAN_SPEC,
	...proposedFlows(),
};
const idsOf = (groups: { id: string }[]) => groups.map((group) => group.id);

describe("groupByLane", () => {
	it.each(Object.entries(flows))(
		"%s: every column lands in exactly one lane, in lane order",
		(_name, spec) => {
			const layout = layoutOf(spec);
			const groups = groupByLane(layout, []);
			const stages = groups.flatMap((group) =>
				group.columns.map((column) => column.stage),
			);

			expect([...stages].sort()).toEqual(
				layout.columns.map((column) => column.stage).sort(),
			);
			expect(idsOf(groups)).toEqual(
				LANES.map((lane) => lane.id).filter((id) => idsOf(groups).includes(id)),
			);
		},
	);

	it("gives every lane one English title whatever the flow's language", () => {
		const russian = flows["claude-sol"];
		const groups = groupByLane(layoutOf(russian ?? KANBAN_SPEC), []);

		expect(groups.map((group) => group.title)).toEqual([
			"Backlog",
			"To start",
			"Working",
			"Checking",
			"Needs you",
			"Review",
			"PR / merge",
			"Done",
			"Canceled",
		]);
		expect(
			groups
				.find((group) => group.id === "working")
				?.columns.map((c) => c.title),
		).toContain("Пишет Claude");
	});

	it("shows a card's real stage as a chip only in a lane of several stages", () => {
		const groups = groupByLane(
			layoutOf(flows["claude-sol"] ?? KANBAN_SPEC),
			[],
		);
		const working = groups.find((group) => group.id === "working");
		const backlog = groups.find((group) => group.id === "backlog");

		expect(working && stageChip(working, "building")).toBe("Пишет Claude");
		expect(backlog && stageChip(backlog, "backlog")).toBeNull();
	});

	it("puts attention stages of any project into Needs you after the merge", () => {
		const ops = layoutOf(flows["ops.v4"] ?? KANBAN_SPEC);
		const plain = {
			columns: ops.columns.map((column) =>
				column.stage === "check"
					? { ...column, role: ColumnRole.Machine }
					: column,
			),
			fallback: [],
		};
		const asked = {
			columns: ops.columns.map((column) =>
				column.stage === "check"
					? { ...column, role: ColumnRole.Attention }
					: column,
			),
			fallback: [],
		};
		const lane = (layout: typeof ops, id: string) =>
			groupByLane(layout, [])
				.find((group) => group.id === id)
				?.columns.map((column) => column.stage);

		expect(lane(plain, "needsYou")).toEqual(["needs_human"]);
		expect(lane(mergeLayouts([plain, ops]), "review")).toEqual(["check"]);
		expect(lane(mergeLayouts([ops, plain]), "review")).toEqual(["check"]);
		expect(lane(mergeLayouts([ops, asked]), "needsYou")).toEqual([
			"check",
			"needs_human",
		]);
	});

	it("hides Planning, Waiting and Goals while empty on the board, and empty lanes in the list", () => {
		const layout = layoutOf(flows["claude-sol.v8"] ?? KANBAN_SPEC);
		const empty = groupByLane(layout, []);

		expect(idsOf(empty)).toContain("waiting");
		expect(idsOf(empty)).toContain("planning");
		expect(idsOf(boardLanes(empty))).toEqual([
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
		expect(idsOf(listLanes(empty))).toEqual([]);

		const held = groupByLane(layout, [boardRow("P-1", "epic", 1)]);

		expect(idsOf(boardLanes(held))).toContain("goals");
		expect(idsOf(listLanes(held))).toEqual(["goals"]);
	});

	it("lists Needs you first, then the lanes in flow order with Review and PR / merge right before Done", () => {
		const layout = layoutOf(flows["claude-sol.v8"] ?? KANBAN_SPEC);
		const stages = layout.columns.map((column) => column.stage);
		const rows = stages.map((stage, index) =>
			boardRow(`P-${index + 1}`, stage, index + 1),
		);

		const order = [
			"needsYou",
			"backlog",
			"start",
			"planning",
			"working",
			"checking",
			"waiting",
			"goals",
			"review",
			"pr",
			"done",
			"canceled",
		];

		expect(idsOf(listLanes(groupByLane(layout, rows)))).toEqual(order);
		expect(idsOf(boardLanes(groupByLane(layout, rows)))).toEqual(order);
	});

	it("puts a card whose effect threw into Needs you whatever its stage", () => {
		const layout = layoutOf(KANBAN_SPEC);
		const failed = {
			...boardRow("P-1", "building", 1),
			effectError: { effect: "build", message: "x" },
		};
		const groups = groupByLane(layout, [failed]);

		expect(
			groups.find((group) => group.id === "needsYou")?.rows.map((r) => r.key),
		).toEqual(["P-1"]);
		expect(groups.find((group) => group.id === "working")?.rows).toEqual([]);
	});

	it("puts a card with a proposal into Needs you whatever its stage, and keeps its real stage", () => {
		const layout = layoutOf(flows["ops.v4"] ?? KANBAN_SPEC);
		const proposed = {
			...boardRow("P-1", "backlog", 1),
			proposal: { id: "prp_1", summary: "s" },
		};
		const groups = groupByLane(layout, [
			proposed,
			boardRow("P-2", "backlog", 2),
		]);
		const keysIn = (id: string) =>
			groups.find((group) => group.id === id)?.rows.map((row) => row.key);

		expect(keysIn("needsYou")).toEqual(["P-1"]);
		expect(keysIn("backlog")).toEqual(["P-2"]);
		expect(groups.flatMap((group) => group.rows)).toHaveLength(2);
		expect(proposed.stage).toBe("backlog");
	});

	it("leaves a card with a proposal in its own lane when the layout has no Needs you lane", () => {
		const layout = layoutOf(flows["ops.v4"] ?? KANBAN_SPEC);
		const bare = {
			...layout,
			columns: layout.columns.filter(
				(column) => column.role !== ColumnRole.Attention,
			),
		};
		const proposed = {
			...boardRow("P-1", "backlog", 1),
			proposal: { id: "prp_1", summary: "s" },
		};
		const groups = groupByLane(bare, [proposed]);

		expect(groups.find((group) => group.id === "backlog")?.rows).toHaveLength(
			1,
		);
	});
});
