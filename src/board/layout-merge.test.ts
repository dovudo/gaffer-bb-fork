import { describe, expect, it } from "vitest";
import { ColumnRole, DragRule } from "../spec/index.js";
import { mergeLayouts } from "./layout-merge.js";
import type { BoardLayout, LayoutColumn } from "./schema-layout.js";

const column = (stage: string, title = stage): LayoutColumn => ({
	stage,
	title,
	icon: "",
	drag: DragRule.Free,
	drop: false,
	role: ColumnRole.Machine,
});
const layout = (stages: string[], fallback: string[] = []): BoardLayout => ({
	columns: stages.map((stage) => column(stage)),
	fallback: fallback.map((stage) => column(stage)),
});
const stagesOf = (merged: BoardLayout) =>
	merged.columns.map((item) => item.stage);

describe("mergeLayouts", () => {
	it("keeps the richest layout's order and inserts other stages after their nearest known stage", () => {
		const kanban = layout([
			"backlog",
			"todo",
			"building",
			"verifying",
			"review",
			"done",
		]);
		const sol = layout([
			"backlog",
			"todo",
			"building",
			"verifying",
			"review",
			"needs_human",
			"done",
			"canceled",
		]);
		const custom = layout([
			"backlog",
			"verifying",
			"ai_review",
			"review",
			"done",
		]);

		expect(stagesOf(mergeLayouts([kanban, sol, custom]))).toEqual([
			"backlog",
			"todo",
			"building",
			"verifying",
			"ai_review",
			"review",
			"needs_human",
			"done",
			"canceled",
		]);
	});

	it("takes titles from the richest layout and the first one on a tie", () => {
		const first: BoardLayout = {
			columns: [column("review", "Human review")],
			fallback: [],
		};
		const second: BoardLayout = {
			columns: [column("review", "Waiting for you")],
			fallback: [],
		};

		expect(mergeLayouts([first, second]).columns[0]?.title).toBe(
			"Human review",
		);
		expect(mergeLayouts([second, first]).columns[0]?.title).toBe(
			"Waiting for you",
		);
	});

	it("puts a stage with no known stage before it first", () => {
		const base = layout(["todo", "done", "extra"]);
		const other = layout(["intake", "todo"]);

		expect(stagesOf(mergeLayouts([base, other]))).toEqual([
			"intake",
			"todo",
			"done",
			"extra",
		]);
	});

	it("joins fallback entries without repeats or stages a column has", () => {
		const left = layout(["backlog", "security"], ["todo", "done"]);
		const right = layout(["backlog", "todo"], ["done", "canceled"]);
		const merged = mergeLayouts([left, right]);

		expect(stagesOf(merged)).toEqual(["backlog", "todo", "security"]);
		expect(merged.fallback.map((item) => item.stage)).toEqual([
			"done",
			"canceled",
		]);
	});

	it("is empty over no layouts", () => {
		expect(mergeLayouts([])).toEqual({ columns: [], fallback: [] });
	});
});
