import type { DragEvent } from "react";
import type { BoardLayout } from "../../src/board/ui.js";
import { dropRefusal, laneRefusalIn } from "../../src/ui/index.js";
import type { ColumnProps } from "./column-props.js";

// What a lane's drop target needs: a board column or a drop strip target.
export type DropProps = Pick<
	ColumnProps,
	"lane" | "lanes" | "state" | "locked" | "onMove"
>;

// The drag events of one lane as a drop target; `target` says whether the drag may land here.
// `layout` is the shown layout (useBoardLayout) the refusal reads.
export const dropHandlers = (
	props: DropProps,
	target: boolean,
	layout: BoardLayout,
) => {
	const { lane, lanes, state } = props;
	const { drag } = state;
	const own =
		drag?.from !== undefined &&
		lane.columns.some((column) => column.stage === drag.from);

	return {
		onDragOver: (event: DragEvent) => {
			if (!target) {
				if (drag && !own) {
					state.setRefused(laneRefusalIn(layout, lanes, lane, drag.from, drag));
				}

				return;
			}

			event.preventDefault();
			event.dataTransfer.dropEffect = "move";
			state.setOver(lane.id);
			state.setRefused(null);
		},
		onDragLeave: () => {
			state.setOver((current: string | null) =>
				current === lane.id ? null : current,
			);
			state.setRefused(null);
		},
		onDrop: (event: DragEvent) => {
			event.preventDefault();

			const stage = state.landing(lane);

			if (drag && target && stage !== null) {
				const reason = dropRefusal(drag.key, props.locked.has(drag.key));

				if (reason === null) {
					props.onMove(drag.key, stage);
				} else {
					state.setDropNotice(reason);
				}
			}

			state.endDrag();
		},
	};
};
