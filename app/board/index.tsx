import type { BoardRow } from "../../src/board/ui.js";
import type { SelectionProps } from "../shared/index.js";
import { BoardColumn } from "./column.js";
import { Notice } from "./notice.js";
import type { DangerFor, StopHandler } from "./types.js";
import { useBoardColumns } from "./use-board-columns.js";
import { useDrag } from "./use-drag.js";

export type { DangerFor, StopHandler } from "./types.js";

// Board view: one column per column of the shown layout (useBoardLayout). A card may be dragged only to
// a column `humanMoveIn` allows; other columns dim while the drag runs, and hovering one says why it is
// refused. A column header click collapses the column to a narrow strip; the choice is kept
// per column. `locked` keys (approved, waiting for the merge) cannot be dragged.
export const BoardView = (
	props: {
		rows: readonly BoardRow[];
		locked: ReadonlySet<string>;
		highlighted: ReadonlySet<string>;
		onMove: (key: string, to: string) => void;
		onStop: StopHandler;
		danger: DangerFor;
		onEpic: (key: string) => void;
	} & SelectionProps,
) => {
	const state = useDrag();
	const board = useBoardColumns(props.rows, props);
	const notice = state.refused ?? state.dropNotice;

	return (
		<div className="relative flex min-h-0 flex-1">
			<div
				ref={board.container}
				className="flex min-h-0 flex-1 gap-2 overflow-x-auto p-3"
			>
				{board.groups.map(({ column }) => (
					<BoardColumn
						key={column.stage}
						column={column}
						rows={board.rowsOf(column.stage)}
						{...board.shownOf(column.stage)}
						collapsed={board.isCollapsed(column.stage)}
						state={state}
						locked={props.locked}
						highlighted={props.highlighted}
						selected={props.selected}
						onToggle={() => board.toggle(column.stage)}
						onExpand={() => board.expand(column.stage)}
						onMove={props.onMove}
						onStop={props.onStop}
						danger={props.danger}
						onEpic={props.onEpic}
						onOpen={props.onOpen}
					/>
				))}
			</div>
			{notice && <Notice text={notice} />}
		</div>
	);
};
