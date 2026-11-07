import { useState } from "react";
import { type BoardRow, Stage } from "../../src/board/ui.js";
import { groupByStage, shownRows } from "../../src/ui/index.js";
import {
	type SelectionProps,
	useBoardLayout,
	useSelectionKeys,
} from "../shared/index.js";

// The list's section state over groupByStage(useBoardLayout(), rows): the non-empty columns, which are
// collapsed (done and canceled start so) or expanded past the row cap, and the selection keys over the
// shown rows. Every function takes a stage id.
export const useListState = (
	rows: readonly BoardRow[],
	selection: SelectionProps,
) => {
	const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(
		new Set([Stage.Done, Stage.Canceled]),
	);
	const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
	const groups = groupByStage(useBoardLayout(), rows).filter(
		(group) => group.rows.length > 0,
	);
	const rowsOf = (stage: string) =>
		groups.find((group) => group.column.stage === stage)?.rows ?? [];
	const shownOf = (stage: string) =>
		shownRows(stage, rowsOf(stage), expanded.has(stage));
	const visible = groups.map((group) => group.column);

	useSelectionKeys(
		visible.flatMap(({ stage }) =>
			collapsed.has(stage) ? [] : shownOf(stage).shown.map((row) => row.key),
		),
		selection,
	);

	return {
		visible,
		shownOf,
		rowsOf,
		isOpen: (stage: string) => !collapsed.has(stage),
		toggle: (stage: string) =>
			setCollapsed((current) => {
				const next = new Set(current);

				if (!next.delete(stage)) {
					next.add(stage);
				}

				return next;
			}),
		expand: (stage: string) =>
			setExpanded((current) => new Set(current).add(stage)),
	};
};
