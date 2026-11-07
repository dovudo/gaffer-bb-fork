import { expect, it } from "vitest";
import { Column } from "../board/ui.js";
import { applyMove, rollbackMove } from "./board-move.js";

interface Row {
	key: string;
	stage: string;
	column: Column;
	version: number;
	title: string;
}

const row = (
	key: string,
	column: Column,
	version = 1,
	title = key,
	stage: string = column,
): Row => ({ key, stage, column, version, title });

it("applyMove changes only the moved row", () => {
	const rows = [row("A", Column.Todo), row("B", Column.Todo)];
	const next = applyMove(rows, "A", "backlog");
	expect(next[0]?.column).toBe(Column.Backlog);
	expect(next[0]?.stage).toBe("backlog");
	expect(next[1]).toBe(rows[1]);
	expect(rows[0]?.column).toBe(Column.Todo);
});

it("applyMove to needs_human sets the stage and its column", () => {
	const next = applyMove([row("A", Column.Todo)], "A", "needs_human");
	expect(next[0]?.stage).toBe("needs_human");
	expect(next[0]?.column).toBe(Column.NeedsHuman);
});

it("applyMove to a custom stage sets the stage and keeps the column", () => {
	const next = applyMove([row("A", Column.Backlog)], "A", "security");
	expect(next[0]?.stage).toBe("security");
	expect(next[0]?.column).toBe(Column.Backlog);
});

it("rollback restores only the moved row and keeps updates to other rows", () => {
	const before = row("A", Column.Todo);
	const optimistic = applyMove([before, row("B", Column.Todo)], "A", "backlog");
	const current = optimistic.map((r) =>
		r.key === "B"
			? {
					...r,
					stage: "building",
					column: Column.Building,
					version: 2,
					title: "B2",
				}
			: r,
	);
	const restored = rollbackMove(current, "A", before);
	expect(restored[0]).toEqual(before);
	expect(restored[1]).toEqual(row("B", Column.Building, 2, "B2"));
});

it("rollback restores a move into a custom stage", () => {
	const before = row("A", Column.Backlog);
	const current = applyMove([before], "A", "security");
	expect(rollbackMove(current, "A", before)).toEqual([before]);
});

it("rollback leaves the row alone when the server already changed it", () => {
	const before = row("A", Column.Todo);
	const current = [row("A", Column.Building, 2)];
	expect(rollbackMove(current, "A", before)).toBe(current);
});

it("rollback of a row that left the list changes nothing", () => {
	const current = [row("B", Column.Todo)];
	expect(rollbackMove(current, "A", row("A", Column.Todo))).toBe(current);
});
