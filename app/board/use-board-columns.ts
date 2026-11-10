import { useRef, useState } from "react";
import type { BoardRow } from "../../src/board/ui.js";
import {
	boardLanes,
	groupByLane,
	type LaneId,
	shownRows,
} from "../../src/ui/index.js";
import {
	type SelectionProps,
	useBoardLayout,
	useFlip,
	useSelectionKeys,
} from "../shared/index.js";
import { useCollapsed } from "./use-collapsed.js";

// The board's lane state: boardLanes(groupByLane(useBoardLayout(), rows)), which lanes are collapsed
// (useCollapsed) or expanded past shownRows' cap, the selection keys over the shown cards, and the card
// animation (useFlip keyed by lane). Every function takes a lane id.
export const useBoardColumns = (
	rows: readonly BoardRow[],
	selection: SelectionProps,
) => {
	const [expanded, setExpanded] = useState<ReadonlySet<LaneId>>(new Set());
	const container = useRef<HTMLDivElement>(null);
	const all = groupByLane(useBoardLayout(), rows);
	const lanes = boardLanes(all);
	const rowsOf = (lane: LaneId) =>
		lanes.find((group) => group.id === lane)?.rows ?? [];
	const shownOf = (lane: LaneId) =>
		shownRows(lane, rowsOf(lane), expanded.has(lane));
	const shownKeys = (lane: LaneId) => shownOf(lane).shown.map((row) => row.key);
	const ids = lanes.map((group) => group.id);

	useSelectionKeys(ids.flatMap(shownKeys), selection);

	const { isCollapsed, toggle } = useCollapsed(
		(lane) => rowsOf(lane).length === 0,
	);

	// Card places change only when a card changes lane or order, or a lane collapses.
	useFlip(
		container,
		ids
			.map((lane) => (isCollapsed(lane) ? "-" : shownKeys(lane).join(",")))
			.join("|"),
	);

	return {
		container,
		lanes,
		rowsOf,
		shownOf,
		isCollapsed,
		toggle,
		expand: (lane: LaneId) =>
			setExpanded((current) => new Set(current).add(lane)),
	};
};
