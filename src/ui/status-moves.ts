import type { BoardLayout, LayoutColumn } from "../board/ui.js";
import { humanMoveIn } from "./layout-drop.js";
import type { DropRow } from "./types-layout.js";

// The columns a person may move the shown task into from its panel: the same set a drag may land in
// (humanMoveIn), in board order. Empty when gaffer drives the stage or nothing accepts the task.
export const statusMoves = (
	layout: BoardLayout | null,
	from: string,
	row: DropRow,
): LayoutColumn[] =>
	layout === null
		? []
		: layout.columns.filter(
				(column) => humanMoveIn(layout, from, column.stage, row) !== null,
			);
