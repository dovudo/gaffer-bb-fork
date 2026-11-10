import type { BoardRow } from "../../src/board/ui.js";
import type { LaneGroup } from "../../src/ui/index.js";
import type { SelectionProps } from "../shared/index.js";
import type { DangerFor, StopHandler } from "./types.js";
import type { DragState } from "./use-drag.js";

export interface ColumnProps {
	lane: LaneGroup;
	// Every lane of the board, for the refusal text that names the lanes that take a card.
	lanes: readonly LaneGroup[];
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
	// `to` is the stage the drop resolved to (laneMoveIn).
	onMove: (key: string, to: string) => void;
	onStop: StopHandler;
	danger: DangerFor;
	onEpic: (key: string) => void;
	onOpen: SelectionProps["onOpen"];
}
