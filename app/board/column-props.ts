import type { BoardRow, LayoutColumn } from "../../src/board/ui.js";
import type { SelectionProps } from "../shared/index.js";
import type { DangerFor, StopHandler } from "./types.js";
import type { DragState } from "./use-drag.js";

export interface ColumnProps {
	column: LayoutColumn;
	rows: readonly BoardRow[];
	shown: readonly BoardRow[];
	hidden: number;
	collapsed: boolean;
	state: DragState;
	locked: ReadonlySet<string>;
	highlighted: ReadonlySet<string>;
	selected: string | null;
	onToggle: () => void;
	onExpand: () => void;
	// `to` is the target stage id.
	onMove: (key: string, to: string) => void;
	onStop: StopHandler;
	danger: DangerFor;
	onEpic: (key: string) => void;
	onOpen: SelectionProps["onOpen"];
}
