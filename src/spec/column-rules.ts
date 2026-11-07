import { DragRule } from "./drag.js";
import { kanbanColumns } from "./kanban-columns.js";
import type { ColumnRules, FlowSpec } from "./types.js";

// Each field from the column itself, then the KANBAN_SPEC column of the same stage, then free/false.
export const columnRules = (
	column: Pick<FlowSpec["columns"][number], "stage" | "drag" | "drop">,
): ColumnRules => {
	const kanban = kanbanColumns.find((entry) => entry.stage === column.stage);

	return {
		drag: column.drag ?? kanban?.drag ?? DragRule.Free,
		drop: column.drop ?? kanban?.drop ?? false,
	};
};
