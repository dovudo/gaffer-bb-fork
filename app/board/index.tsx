import type { BoardRow } from "../../src/board/ui.js";
import type { SelectionProps } from "../shared/index.js";
import { BoardColumn } from "./column.js";
import { GoalRows } from "./goal-rows.js";
import { Notice } from "./notice.js";
import type { DangerFor, StopHandler } from "./types.js";
import { useBoardColumns } from "./use-board-columns.js";
import { useDrag } from "./use-drag.js";

export type { DangerFor, StopHandler } from "./types.js";

// Board view: one column per lane of the shown layout (groupByLane, ADR 0060). A card may be dragged only
// to a lane `laneMoveIn` allows (the lane's only stage that takes it); other lanes dim while the drag runs,
// and hovering one says why it is refused. A lane header click collapses it to a narrow strip; the choice
// is kept per lane. `locked` keys (approved, waiting for the merge) cannot be dragged.
export const BoardView = (
	props: {
		rows: readonly BoardRow[];
		// Every row, before the filters: a goal card lists its tasks from these.
		all: readonly BoardRow[];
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
			<GoalRows.Provider value={props.all}>
				<div
					ref={board.container}
					className="flex min-h-0 flex-1 gap-2 overflow-x-auto p-3"
				>
					{board.lanes.map((lane) => (
						<BoardColumn
							key={lane.id}
							lane={lane}
							lanes={board.lanes}
							rows={board.rowsOf(lane.id)}
							{...board.shownOf(lane.id)}
							collapsed={board.isCollapsed(lane.id)}
							state={state}
							locked={props.locked}
							highlighted={props.highlighted}
							selected={props.selected}
							onToggle={() => board.toggle(lane.id)}
							onExpand={() => board.expand(lane.id)}
							onMove={props.onMove}
							onStop={props.onStop}
							danger={props.danger}
							onEpic={props.onEpic}
							onOpen={props.onOpen}
						/>
					))}
				</div>
			</GoalRows.Provider>
			{notice && <Notice text={notice} />}
		</div>
	);
};
