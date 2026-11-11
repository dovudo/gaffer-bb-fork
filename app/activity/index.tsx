import { useCallback, useMemo } from "react";
import type { ActivityEvent } from "../../src/board/ui.js";
import { type ActivityRow, activityRows } from "../../src/ui/index.js";
import { FlowTable } from "../flow/index.js";
import { type SelectionProps, useSelectionKeys } from "../shared/index.js";
import { Row } from "./row.js";

// Selection id of one feed row; `index` keeps two events of a task at the same time apart.
const rowId = (row: ActivityRow, index: number) =>
	`${row.taskKey}:${row.at}:${index}`;

// Activity feed: comments across all tasks of the project, newest first.
// Gaffer's bookkeeping reads as quiet lines with a tone; comments and failures stand out.
// `selected` is a row id; `onSelect` gets a row id, `onOpen` the task key of the row.
export const ActivityView = (
	props: { events: readonly ActivityEvent[] } & SelectionProps,
) => {
	const { events, selected, onSelect, onOpen } = props;
	const rows = useMemo(() => activityRows(events), [events]);
	const ids = useMemo(() => rows.map(rowId), [rows]);
	const openId = useCallback(
		(id: string) => {
			const row = rows[ids.indexOf(id)];

			if (row) {
				onOpen(row.taskKey);
			}
		},
		[rows, ids, onOpen],
	);

	useSelectionKeys(ids, { selected, onSelect, onOpen: openId });

	if (rows.length === 0) {
		return (
			<div className="min-h-0 flex-1 overflow-y-auto">
				<FlowTable />
				<div className="p-6 text-sm text-muted-foreground">No activity yet</div>
			</div>
		);
	}

	return (
		<div className="min-h-0 flex-1 overflow-y-auto">
			<FlowTable />
			{rows.map((row, index) => {
				const id = rowId(row, index);

				return (
					<Row key={id} row={row} selected={id === selected} onOpen={onOpen} />
				);
			})}
		</div>
	);
};
