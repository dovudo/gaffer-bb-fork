import { describe, expect, it } from "vitest";
import { focusGroups, nextAfter, shownSelection } from "./focus-order.js";
import { LaneId } from "./lane-table.js";

const row = (
	key: string,
	fields: { waitingSince?: number | null; priority?: string; lane?: LaneId },
	flags: { attention?: boolean; proposal?: { id: string } } = {},
) => ({
	key,
	priority: fields.priority ?? "none",
	waitingSince: fields.waitingSince,
	lane: fields.lane,
	attention: flags.attention ?? false,
	proposal: flags.proposal,
});

const keys = (rows: readonly { key: string }[]) => rows.map((item) => item.key);

describe("focusGroups", () => {
	it("orders decisions longest-waiting first, then by priority; a row without a record last", () => {
		const waits = { attention: true };
		const groups = focusGroups(
			[
				row("A-1", { waitingSince: 300, priority: "urgent" }, waits),
				row("A-2", { waitingSince: null, priority: "urgent" }, waits),
				row("A-3", { waitingSince: 100 }, waits),
				row("A-4", { waitingSince: 300, priority: "high" }, waits),
				row("A-5", { waitingSince: 300 }, { attention: true }),
			],
			(item) => item.lane,
		);

		expect(keys(groups.decide)).toEqual(["A-3", "A-1", "A-4", "A-5", "A-2"]);
	});

	it("orders start questions longest-waiting first, priority only between equal waits", () => {
		const proposal = { proposal: { id: "p" } };
		const groups = focusGroups(
			[
				row("S-1", { waitingSince: 50, priority: "low" }, proposal),
				row("S-2", { waitingSince: 90, priority: "urgent" }, proposal),
				row("S-3", { waitingSince: 10, priority: "urgent" }, proposal),
				row("S-4", { waitingSince: 1 }, proposal),
				row("S-5", { waitingSince: 50, priority: "high" }, proposal),
				row("S-6", { waitingSince: null, priority: "urgent" }, proposal),
			],
			(item) => item.lane,
		);

		expect(keys(groups.start)).toEqual([
			"S-4",
			"S-3",
			"S-5",
			"S-1",
			"S-2",
			"S-6",
		]);
	});

	it("orders agents at work longest-running first and drops rows of no section", () => {
		const groups = focusGroups(
			[
				row("R-1", { waitingSince: 20, lane: LaneId.Working }),
				row("R-2", { waitingSince: 5, lane: LaneId.Checking }),
				row("B-1", { waitingSince: 1, lane: LaneId.Backlog }),
			],
			(item) => item.lane,
		);

		expect(keys(groups.running)).toEqual(["R-2", "R-1"]);
		expect(groups.decide).toEqual([]);
		expect(groups.start).toEqual([]);
	});
});

describe("selection", () => {
	it("moves to the next row after a settled one, else the one before", () => {
		expect(nextAfter(["a", "b", "c"], "b")).toBe("c");
		expect(nextAfter(["a", "b", "c"], "c")).toBe("b");
		expect(nextAfter(["a"], "a")).toBe(null);
		expect(nextAfter(["a", "b"], "gone")).toBe("a");
	});

	it("shows the chosen row while it is queued, else the first", () => {
		expect(shownSelection(["a", "b"], "b")).toBe("b");
		expect(shownSelection(["a", "b"], "gone")).toBe("a");
		expect(shownSelection([], null)).toBe(null);
	});
});
