import { expect, it } from "vitest";
import { Column } from "../board/ui.js";
import {
	activeChips,
	applyFilters,
	clearFilters,
	NO_FILTERS,
	toggleFilter,
} from "./filters.js";

const rows = [
	{
		key: "BBP-1",
		title: "Alpha",
		column: Column.Todo,
		stage: "todo",
		attention: false,
		priority: "high",
		labels: ["ui"],
	},
	{
		key: "BBP-2",
		title: "Beta",
		column: Column.Done,
		stage: "done",
		attention: false,
		priority: "low",
		labels: ["ui", "api"],
	},
	{
		key: "BBP-3",
		title: "Gamma",
		column: Column.Canceled,
		stage: "canceled",
		attention: false,
		priority: "high",
		labels: [],
	},
];

it("applyFilters combines priority, label, hideClosed and text", () => {
	expect(applyFilters(rows, NO_FILTERS).length).toEqual(3);
	expect(
		applyFilters(rows, { ...NO_FILTERS, priority: "high" }).map((r) => r.key),
	).toEqual(["BBP-1", "BBP-3"]);
	expect(
		applyFilters(rows, { ...NO_FILTERS, label: "api" }).map((r) => r.key),
	).toEqual(["BBP-2"]);
	expect(
		applyFilters(rows, { ...NO_FILTERS, hideClosed: true }).map((r) => r.key),
	).toEqual(["BBP-1"]);
	expect(
		applyFilters(rows, { ...NO_FILTERS, text: " gam " }).map((r) => r.key),
	).toEqual(["BBP-3"]);
});

it("toggleFilter sets, switches and clears a value", () => {
	const set = toggleFilter(NO_FILTERS, "priority", "high");
	expect(set.priority).toBe("high");
	expect(toggleFilter(set, "priority", "low").priority).toBe("low");
	expect(toggleFilter(set, "priority", "high").priority).toBe("");
});

it("toggleFilter flips hideClosed and leaves other fields", () => {
	const on = toggleFilter({ ...NO_FILTERS, label: "ui" }, "hideClosed");
	expect(on.hideClosed).toBe(true);
	expect(on.label).toBe("ui");
	expect(toggleFilter(on, "hideClosed").hideClosed).toBe(false);
});

it("activeChips lists only the set filters", () => {
	expect(activeChips(NO_FILTERS)).toEqual([]);
	expect(
		activeChips({
			text: "x",
			priority: "high",
			label: "ui",
			hideClosed: true,
			epic: "BBP-9",
			projects: [],
			attention: false,
			questions: false,
			review: false,
		}),
	).toEqual([
		{ kind: "priority", value: "high" },
		{ kind: "label", value: "ui" },
		{ kind: "epic", value: "BBP-9" },
		{ kind: "hideClosed", value: "" },
	]);
});

it("clearFilters resets everything", () => {
	expect(clearFilters()).toEqual({
		text: "",
		priority: "",
		label: "",
		hideClosed: false,
		epic: null,
		projects: [],
		attention: false,
		questions: false,
		review: false,
	});
});

it("epic filter keeps the epic and its children", () => {
	const withEpic = rows.map((row, index) => ({
		...row,
		key: ["BBP-9", "BBP-2", "BBP-3"][index] ?? row.key,
		epic: ["BBP-1", "BBP-9", "BBP-8"][index],
	}));

	expect(
		applyFilters(withEpic, { ...NO_FILTERS, epic: "BBP-9" }).map((r) => r.key),
	).toEqual(["BBP-9", "BBP-2"]);
});

it("toggleFilter sets, switches and clears the epic", () => {
	const set = toggleFilter(NO_FILTERS, "epic", "BBP-9");
	expect(set.epic).toBe("BBP-9");
	expect(toggleFilter(set, "epic", "BBP-8").epic).toBe("BBP-8");
	expect(toggleFilter(set, "epic", "BBP-9").epic).toBe(null);
});

it("hideClosed keeps a custom stage whose column field says done", () => {
	const security = {
		key: "BBP-4",
		title: "Delta",
		column: Column.Done,
		stage: "security",
		attention: false,
		priority: "low",
		labels: [],
	};

	expect(
		applyFilters([...rows, security], { ...NO_FILTERS, hideClosed: true }).map(
			(r) => r.key,
		),
	).toEqual(["BBP-1", "BBP-4"]);
});

it("the review filter keeps only finished results that wait for a verdict", () => {
	const review = { accept: "approve", back: "rework", plan: false };
	const row = (stage: string, extra: object) => ({
		key: stage,
		title: stage,
		column: Column.Review,
		stage,
		attention: true,
		priority: "none",
		labels: [],
		...extra,
	});
	const rows = [
		row("review", { review }),
		row("needs_human", {}),
		row("review", { review, effectError: { effect: "approve", message: "x" } }),
	];
	const on = toggleFilter(NO_FILTERS, "review");

	expect(applyFilters(rows, on)).toEqual([rows[0]]);
	expect(activeChips(on)).toEqual([{ kind: "review", value: "" }]);
	expect(toggleFilter(on, "review").review).toBe(false);
});
