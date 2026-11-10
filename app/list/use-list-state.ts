import { useState } from "react";
import type { BoardRow } from "../../src/board/ui.js";
import {
	groupByLane,
	LaneId,
	listLanes,
	listOrder,
	shownRows,
} from "../../src/ui/index.js";
import {
	type SelectionProps,
	useBoardLayout,
	useSelectionKeys,
} from "../shared/index.js";

// The list's section state over listLanes(groupByLane(useBoardLayout(), rows)): the non-empty lanes with
// their rows in listOrder, which are collapsed (done and canceled start so) or expanded past the row cap,
// and the selection keys over the shown rows. Every function takes a lane id.
export const useListState = (
	rows: readonly BoardRow[],
	selection: SelectionProps,
) => {
	const [collapsed, setCollapsed] = useState<ReadonlySet<LaneId>>(
		new Set([LaneId.Done, LaneId.Canceled]),
	);
	const [expanded, setExpanded] = useState<ReadonlySet<LaneId>>(new Set());
	const visible = listLanes(groupByLane(useBoardLayout(), rows)).map(
		(group) => ({ ...group, rows: listOrder(group.rows) }),
	);
	const rowsOf = (lane: LaneId) =>
		visible.find((group) => group.id === lane)?.rows ?? [];
	const shownOf = (lane: LaneId) =>
		shownRows(lane, rowsOf(lane), expanded.has(lane));

	useSelectionKeys(
		visible.flatMap(({ id }) =>
			collapsed.has(id) ? [] : shownOf(id).shown.map((row) => row.key),
		),
		selection,
	);

	return {
		visible,
		shownOf,
		rowsOf,
		isOpen: (lane: LaneId) => !collapsed.has(lane),
		toggle: (lane: LaneId) =>
			setCollapsed((current) => {
				const next = new Set(current);

				if (!next.delete(lane)) {
					next.add(lane);
				}

				return next;
			}),
		expand: (lane: LaneId) =>
			setExpanded((current) => new Set(current).add(lane)),
	};
};
