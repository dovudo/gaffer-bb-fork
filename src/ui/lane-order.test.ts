import { describe, expect, it } from "vitest";
import { boardRow } from "../../test/fixtures/board-row.js";
import { layoutOf } from "../board/layout.js";
import { type BoardRow, Priority } from "../board/ui.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { laneCollapsedPref, toggledCollapsed } from "./lane-collapsed.js";
import { needsYouCount, needsYouTotal, reviewTotal } from "./lane-count.js";
import { listOrder } from "./lane-order.js";
import { LaneId } from "./lane-table.js";
import { groupByLane } from "./lanes.js";

const card = (key: string, patch: Partial<BoardRow>): BoardRow => ({
	...boardRow(key, "building", 1),
	...patch,
});

describe("listOrder", () => {
	it("puts attention first, then priority, then the latest update", () => {
		const rows = [
			card("A", { priority: Priority.Low, updatedAt: 9 }),
			card("B", { priority: Priority.Urgent, updatedAt: 1 }),
			card("C", { priority: Priority.Urgent, updatedAt: 5 }),
			card("D", { priority: Priority.None, updatedAt: 1, attention: true }),
			card("E", {
				priority: Priority.None,
				updatedAt: 1,
				effectError: { effect: "x", message: "y" },
			}),
		];

		expect(listOrder(rows).map((row) => row.key)).toEqual([
			"D",
			"E",
			"C",
			"B",
			"A",
		]);
	});
});

describe("needsYouCount", () => {
	const layout = layoutOf(KANBAN_SPEC);
	const review = {
		accept: "approve",
		back: "rework",
		plan: false,
		marks: null,
	};
	const rows = [
		{ ...boardRow("P-1", "review", 1), review },
		boardRow("P-2", "needs_human", 2),
		boardRow("P-3", "building", 3),
		{
			...boardRow("P-4", "building", 4),
			effectError: { effect: "build", message: "x" },
		},
		{
			...boardRow("P-5", "needs_human", 5),
			effectError: { effect: "build", message: "x" },
		},
	];

	it("is the lane's cards, the effect-error cards of other stages among them, once each", () => {
		const groups = groupByLane(layout, rows);

		// Without a record of the wait, the oldest created first (oldestWaitingFirst).
		expect(
			groups.find((g) => g.id === "needsYou")?.rows.map((row) => row.key),
		).toEqual(["P-2", "P-4", "P-5"]);
		expect(groups.find((g) => g.id === "working")?.rows).toHaveLength(1);
		expect(needsYouCount(groups)).toBe(3);
		expect(needsYouTotal(layout, rows)).toBe(3);
		expect(needsYouTotal(null, rows)).toBe(2);
	});

	it("counts a finished result under Review, not under Needs you (ADR 0082)", () => {
		const groups = groupByLane(layout, rows);

		expect(
			groups.find((g) => g.id === "review")?.rows.map((row) => row.key),
		).toEqual(["P-1"]);
		expect(reviewTotal(layout, rows)).toBe(1);
		expect(reviewTotal(null, rows)).toBe(1);

		const failed: BoardRow[] = [
			{
				...boardRow("P-1", "review", 1),
				review,
				effectError: { effect: "approve", message: "x" },
			},
		];

		expect(reviewTotal(layout, failed)).toBe(0);
		expect(needsYouTotal(layout, failed)).toBe(1);
	});
});

describe("needsYouCount with proposals", () => {
	const layout = layoutOf(KANBAN_SPEC);
	const proposal = { id: "prp_1", summary: "s" };

	it("counts a card with a proposal once, in whatever stage it is", () => {
		const rows = [
			{ ...boardRow("P-1", "backlog", 1), proposal },
			{ ...boardRow("P-2", "review", 2), proposal },
			boardRow("P-3", "building", 3),
		];
		const groups = groupByLane(layout, rows);

		expect(needsYouCount(groups)).toBe(2);
		expect(needsYouTotal(layout, rows)).toBe(2);
		expect(needsYouTotal(null, rows)).toBe(2);
	});

	it("counts it outside the lane when the layout has no Needs you lane", () => {
		const bare = {
			...layout,
			columns: layout.columns.filter((column) => column.role !== "attention"),
		};
		const rows = [{ ...boardRow("P-1", "backlog", 1), proposal }];

		expect(needsYouTotal(bare, rows)).toBe(1);
	});
});

describe("collapsed keys", () => {
	it("reads a lane key, then the old key of the same meaning, and ignores the rest", () => {
		const old = {
			todo: true,
			building: true,
			needsHuman: true,
			backlog: false,
		};

		expect(laneCollapsedPref(old, LaneId.Start)).toBe(true);
		expect(laneCollapsedPref(old, LaneId.NeedsYou)).toBe(true);
		expect(laneCollapsedPref(old, LaneId.Backlog)).toBe(false);
		expect(laneCollapsedPref(old, LaneId.Working)).toBeUndefined();
		expect(laneCollapsedPref({ ...old, start: false }, LaneId.Start)).toBe(
			false,
		);
		expect(laneCollapsedPref({}, LaneId.Done)).toBeUndefined();
	});

	it("stores lane keys only after a toggle, keeping the migrated choices", () => {
		expect(
			toggledCollapsed({ todo: true, building: true }, LaneId.Working, true),
		).toEqual({ start: true, working: true });
	});
});
