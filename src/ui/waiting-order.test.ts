import { describe, expect, it } from "vitest";
import { boardRow } from "../../test/fixtures/board-row.js";
import { layoutOf } from "../board/layout.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { groupByLane } from "./lanes.js";
import { oldestWaitingFirst } from "./waiting-order.js";

const waited = (key: string, createdAt: number, since: number | null) => ({
	...boardRow(key, "needs_human", createdAt),
	waitingSince: since,
});

describe("oldestWaitingFirst", () => {
	it("puts the longest wait on top, rows without a record after, oldest created first", () => {
		const rows = [
			waited("A-1", 5, 300),
			waited("A-2", 9, null),
			waited("A-3", 1, 100),
			waited("A-4", 2, null),
			waited("A-5", 7, 300),
		];

		expect(oldestWaitingFirst(rows).map((row) => row.key)).toEqual([
			"A-3",
			"A-1",
			"A-5",
			"A-4",
			"A-2",
		]);
	});

	it("orders the Needs you lane so, while other lanes stay newest first", () => {
		const groups = groupByLane(layoutOf(KANBAN_SPEC), [
			waited("N-1", 1, 500),
			waited("N-2", 2, 100),
			boardRow("B-1", "backlog", 1),
			boardRow("B-2", "backlog", 2),
		]);
		const keysIn = (id: string) =>
			groups.find((group) => group.id === id)?.rows.map((row) => row.key);

		expect(keysIn("needsYou")).toEqual(["N-2", "N-1"]);
		expect(keysIn("backlog")).toEqual(["B-2", "B-1"]);
	});
});
