import { expect, it } from "vitest";
import type { BoardRow } from "../board/ui.js";
import { Column, Priority, Stage } from "../board/ui.js";
import { isFiltered, labelsOf, newestFirst } from "./filter-rows.js";
import { NO_FILTERS } from "./filters.js";

const row = (
	number: number,
	createdAt: number,
	labels: string[],
): BoardRow => ({
	id: `id${number}`,
	tracker: "BBP",
	key: `BBP-${number}`,
	number,
	title: "Title",
	description: "",
	status: Stage.Todo,
	priority: Priority.None,
	labels,
	version: 1,
	blockedBy: [],
	createdAt,
	updatedAt: createdAt,
	column: Column.Todo,
	stage: "todo",
	actions: [],
	hiddenEffects: [],
	missingStages: [],
	attention: false,
	ledger: null,
	stopping: false,
});

it("isFiltered is false only with no filter at all", () => {
	expect(isFiltered(NO_FILTERS)).toBe(false);
	expect(isFiltered({ ...NO_FILTERS, text: "x" })).toBe(true);
	expect(isFiltered({ ...NO_FILTERS, priority: "high" })).toBe(true);
	expect(isFiltered({ ...NO_FILTERS, label: "ui" })).toBe(true);
	expect(isFiltered({ ...NO_FILTERS, epic: "BBP-1" })).toBe(true);
	expect(isFiltered({ ...NO_FILTERS, hideClosed: true })).toBe(true);
});

it("labelsOf lists each label once, sorted", () => {
	const rows = [row(1, 1, ["ui", "bug"]), row(2, 1, ["bug"]), row(3, 1, [])];

	expect(labelsOf(rows)).toEqual(["bug", "ui"]);
	expect(labelsOf(null)).toEqual([]);
});

it("newestFirst sorts by createdAt then number, without changing the input", () => {
	const rows = [row(1, 10, []), row(3, 20, []), row(2, 20, []), row(4, 30, [])];
	const before = [...rows];

	expect(newestFirst(rows).map((item) => item.number)).toEqual([4, 3, 2, 1]);
	expect(rows).toEqual(before);
});
