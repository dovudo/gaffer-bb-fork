import { describe, expect, it } from "vitest";
import { columnRules } from "./column-rules.js";
import { DragRule } from "./drag.js";
import { KANBAN_SPEC } from "./kanban.js";
import { parseFlowSpec } from "./parse.js";
import { minimalSpec } from "./test-spec.js";

describe("columnRules", () => {
	it("resolves a stripped kanban column to KANBAN_SPEC's rules", () => {
		for (const column of KANBAN_SPEC.columns) {
			expect(columnRules({ stage: column.stage })).toEqual({
				drag: column.drag ?? DragRule.Free,
				drop: column.drop ?? false,
			});
		}

		expect(columnRules({ stage: "merging" })).toEqual({
			drag: DragRule.Locked,
			drop: false,
		});
	});

	it("takes an explicit value over the kanban one", () => {
		expect(
			columnRules({ stage: "merging", drag: DragRule.Free, drop: true }),
		).toEqual({ drag: DragRule.Free, drop: true });
		expect(columnRules({ stage: "backlog", drop: false }).drop).toBe(false);
	});

	it("gives an unknown stage free and no drop", () => {
		expect(columnRules({ stage: "security" })).toEqual({
			drag: DragRule.Free,
			drop: false,
		});
	});

	it("parses a spec whose columns name no rules, and one that does", () => {
		const spec = minimalSpec();

		expect(parseFlowSpec(spec)).toEqual({ spec });

		const ruled = {
			...spec,
			columns: spec.columns.map((column) => ({
				...column,
				drag: DragRule.Stop,
				drop: true,
			})),
		};

		expect(parseFlowSpec(ruled)).toEqual({ spec: ruled });
	});
});
