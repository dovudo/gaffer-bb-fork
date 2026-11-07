import { expect, it } from "vitest";
import { Column } from "../board/ui.js";
import { shownRows } from "./show-more.js";

const rows = (count: number) =>
	Array.from({ length: count }, (_, index) => index);

it("done with 20 rows shows 15 and hides 5", () => {
	const { shown, hidden } = shownRows(Column.Done, rows(20), false);
	expect(shown.length).toBe(15);
	expect(hidden).toBe(5);
});

it("canceled is truncated the same way", () => {
	const { shown, hidden } = shownRows(Column.Canceled, rows(20), false);
	expect(shown.length).toBe(15);
	expect(hidden).toBe(5);
});

it("expanded shows every row", () => {
	const { shown, hidden } = shownRows(Column.Done, rows(20), true);
	expect(shown.length).toBe(20);
	expect(hidden).toBe(0);
});

it("other columns are never truncated", () => {
	const { shown, hidden } = shownRows(Column.Backlog, rows(20), false);
	expect(shown.length).toBe(20);
	expect(hidden).toBe(0);
});

it("exactly 15 rows hides nothing", () => {
	const { shown, hidden } = shownRows(Column.Done, rows(15), false);
	expect(shown.length).toBe(15);
	expect(hidden).toBe(0);
});
