import { describe, expect, it } from "vitest";
import { SMALL } from "../../test/fixtures/layouts.js";
import { ColumnRole, DragRule } from "../board/ui.js";
import { EMPTY_LAYOUT, lockedLayout, shownLayout } from "./layout-group.js";
import { pageLayout } from "./layout-page.js";

const MERGING = {
	stage: "merging",
	title: "Merging",
	icon: "git-merge",
	drag: DragRule.Locked,
	drop: false,
	role: ColumnRole.Machine,
};
const WITH_FALLBACK = {
	columns: SMALL.columns.filter((column) => column.stage !== "merging"),
	fallback: [MERGING],
};
const stagesOf = (layout: { columns: { stage: string }[] } | null) =>
	layout?.columns.map((column) => column.stage);

describe("shownLayout", () => {
	it("appends a column per row stage the layout lacks, in row order", () => {
		const shown = shownLayout(
			WITH_FALLBACK,
			[{ stage: "security" }, { stage: "merging" }, { stage: "todo" }],
			DragRule.Free,
		);

		expect(stagesOf(shown)?.slice(-2)).toEqual(["security", "merging"]);
		expect(shown.columns.at(-2)).toEqual({
			stage: "security",
			title: "security",
			icon: "",
			drag: DragRule.Free,
			drop: false,
			role: ColumnRole.Machine,
		});
		expect(shown.columns.at(-1)).toEqual(MERGING);
		expect(shown.fallback).toEqual([]);
	});

	it("drops fallback entries no row needs", () => {
		expect(shownLayout(WITH_FALLBACK, [], DragRule.Free).columns).toEqual(
			WITH_FALLBACK.columns,
		);
	});

	it("appends locked, non-droppable columns over EMPTY_LAYOUT", () => {
		expect(
			shownLayout(EMPTY_LAYOUT, [{ stage: "todo" }], DragRule.Locked),
		).toEqual({
			columns: [
				{
					stage: "todo",
					title: "todo",
					icon: "",
					drag: DragRule.Locked,
					drop: false,
					role: ColumnRole.Machine,
				},
			],
			fallback: [],
		});
	});
});

describe("pageLayout", () => {
	it("is null while the layout loads", () => {
		expect(pageLayout(null, null, [{ stage: "todo" }])).toBeNull();
	});

	it("renders a loaded layout with free unknown stages", () => {
		const shown = pageLayout(SMALL, null, [{ stage: "security" }]);

		expect(shown?.columns.at(-1)?.drag).toBe(DragRule.Free);
		expect(stagesOf(shown)?.length).toBe(SMALL.columns.length + 1);
	});

	it("keeps the last good layout locked after a failed refresh", () => {
		const shown = pageLayout(SMALL, "Gaffer: broken", []);

		expect(shown).toEqual(lockedLayout(SMALL));
		expect(shown?.columns.map((column) => column.title)).toEqual(
			SMALL.columns.map((column) => column.title),
		);
		expect(
			shown?.columns.every(
				(column) => column.drag === DragRule.Locked && !column.drop,
			),
		).toBe(true);
	});

	it("shows only the row stages, locked, after a first failure", () => {
		expect(
			stagesOf(pageLayout(null, "Gaffer: broken", [{ stage: "todo" }])),
		).toEqual(["todo"]);
	});
});

describe("shownLayout roles", () => {
	it("gives an unknown stage Attention only when a row there says a person is expected", () => {
		const shown = shownLayout(
			EMPTY_LAYOUT,
			[
				{ stage: "gate", attention: true },
				{ stage: "gate" },
				{ stage: "mystery" },
			],
			DragRule.Locked,
		);

		expect(shown.columns.map((column) => column.role)).toEqual([
			ColumnRole.Attention,
			ColumnRole.Machine,
		]);
	});
});
