import { useRef, useState } from "react";
import type { BoardRow } from "../../src/board/ui.js";
import { groupByStage, shownRows } from "../../src/ui/index.js";
import {
	type SelectionProps,
	useBoardLayout,
	useFlip,
	useSelectionKeys,
} from "../shared/index.js";
import { useCollapsed } from "./use-collapsed.js";

// The board's column state: groupByStage(useBoardLayout(), rows), which stages are shown, collapsed
// (useCollapsed) or expanded past shownRows' cap, the selection keys over the shown cards, and the card
// animation (useFlip keyed by stage). Every function takes a stage id.
export const useBoardColumns = (
	rows: readonly BoardRow[],
	selection: SelectionProps,
) => {
	const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
	const container = useRef<HTMLDivElement>(null);
	const groups = groupByStage(useBoardLayout(), rows);
	const rowsOf = (stage: string) =>
		groups.find((group) => group.column.stage === stage)?.rows ?? [];
	const shownOf = (stage: string) =>
		shownRows(stage, rowsOf(stage), expanded.has(stage));
	const shownKeys = (stage: string) =>
		shownOf(stage).shown.map((row) => row.key);
	const stages = groups.map((group) => group.column.stage);

	useSelectionKeys(stages.flatMap(shownKeys), selection);

	const { isCollapsed, toggle } = useCollapsed(
		(stage) => rowsOf(stage).length === 0,
	);

	// Card places change only when a card changes column or order, or a column collapses.
	useFlip(
		container,
		stages
			.map((stage) => (isCollapsed(stage) ? "-" : shownKeys(stage).join(",")))
			.join("|"),
	);

	return {
		container,
		groups,
		rowsOf,
		shownOf,
		isCollapsed,
		toggle,
		expand: (stage: string) =>
			setExpanded((current) => new Set(current).add(stage)),
	};
};
