import { describe, expect, it } from "vitest";
import { layoutOf } from "../../src/board/layout.js";
import { columnOfStageId } from "../../src/board/ui.js";
import { columnRules, KANBAN_SPEC } from "../../src/spec/index.js";
import { iconColumn } from "../../src/ui/index.js";
import { frozenColumns } from "../fixtures/kanban-frozen/index.js";

describe("KANBAN_SPEC columns", () => {
	it("match today's board order, titles, icons, drag and drop rules", () => {
		expect(layoutOf(KANBAN_SPEC)).toStrictEqual({
			columns: frozenColumns(),
			fallback: [],
		});
	});

	it("resolve to the same rules with drag and drop stripped", () => {
		const stripped = KANBAN_SPEC.columns.map(({ stage }) => ({ stage }));

		expect(stripped.map(columnRules)).toStrictEqual(
			frozenColumns().map(({ drag, drop }) => ({ drag, drop })),
		);
	});

	it("draw each kanban icon with its own column's glyph", () => {
		for (const column of KANBAN_SPEC.columns) {
			expect(iconColumn(column.icon)).toBe(columnOfStageId(column.stage));
		}

		expect(iconColumn("shield")).toBeUndefined();
		expect(iconColumn("constructor")).toBeUndefined();
	});
});
