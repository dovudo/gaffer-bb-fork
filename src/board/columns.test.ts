import { describe, expect, it } from "vitest";
import { Stage } from "../store/index.js";
import { Column, columnOfStageId } from "./column.js";
import { columnOfStage, moveStageOf } from "./columns.js";

describe("columns", () => {
	it("maps every store stage to its column, through one table", () => {
		for (const stage of Object.values(Stage)) {
			expect(columnOfStageId(stage)).toBe(columnOfStage(stage));
		}

		expect(columnOfStageId("needs_human")).toBe(Column.NeedsHuman);
	});

	it("gives a custom stage id no column", () => {
		expect(columnOfStageId("security")).toBeUndefined();
		expect(columnOfStageId("needsHuman")).toBeUndefined();
		expect(columnOfStageId("constructor")).toBeUndefined();
	});

	it("reads a move target as a column value, else as a stage id", () => {
		expect(moveStageOf(Column.NeedsHuman)).toBe("needs_human");
		expect(moveStageOf("needs_human")).toBe("needs_human");
		expect(moveStageOf(Column.Todo)).toBe("todo");
		expect(moveStageOf("security")).toBe("security");
	});
});
