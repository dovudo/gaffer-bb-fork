import { describe, expect, it } from "vitest";
import { boardRow } from "../../test/fixtures/board-row.js";
import { SMALL } from "../../test/fixtures/layouts.js";
import { groupByStage } from "./layout-page.js";

describe("groupByStage", () => {
	it("puts rows newest first under their stage's column, in column order", () => {
		const rows = [
			boardRow("A", "todo", 1),
			boardRow("B", "done", 2),
			boardRow("C", "todo", 3),
		];
		const groups = groupByStage(SMALL, rows);

		expect(groups.map((group) => group.column.stage)).toEqual(
			SMALL.columns.map((column) => column.stage),
		);
		expect(
			groups.map((group) => group.rows.map((item) => item.key).join("")),
		).toEqual(["", "CA", "", "", "", "B", ""]);
	});
});
