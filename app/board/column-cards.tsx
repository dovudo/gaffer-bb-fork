import {
	canDragIn,
	cardQuestion,
	LaneId,
	stageChip,
} from "../../src/ui/index.js";
import { ShowMorePill, useBoardLayout } from "../shared/index.js";
import { Card } from "./card.js";
import type { ColumnProps } from "./column-props.js";

export const ColumnCards = (props: ColumnProps) => {
	const { lane, state } = props;
	const layout = useBoardLayout();

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-2 pb-2">
			{props.shown.map((row) => (
				<Card
					key={row.key}
					row={row}
					highlighted={props.highlighted.has(row.key)}
					selected={row.key === props.selected}
					draggable={canDragIn(layout, row.stage, {
						locked: props.locked.has(row.key),
						stopping: row.stopping,
					})}
					stageChip={stageChip(lane, row.stage)}
					question={lane.id === LaneId.NeedsYou ? cardQuestion(row) : null}
					reviewing={lane.id === LaneId.Review}
					onOpen={props.onOpen}
					onStop={props.onStop}
					danger={props.danger}
					onEpic={props.onEpic}
					onDragStart={state.setDrag}
					onDragEnd={state.endDrag}
				/>
			))}
			{props.hidden > 0 && (
				<ShowMorePill hidden={props.hidden} onClick={props.onExpand} />
			)}
		</div>
	);
};
