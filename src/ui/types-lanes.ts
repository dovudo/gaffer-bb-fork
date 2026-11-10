import type { BoardRow, LayoutColumn } from "../board/ui.js";
import type { LaneId } from "./lane-table.js";

// One board or list lane: its stages' columns in layout order and the rows in them.
export interface LaneGroup<Row = BoardRow> {
	id: LaneId;
	title: string;
	icon: string;
	columns: LayoutColumn[];
	rows: Row[];
}
