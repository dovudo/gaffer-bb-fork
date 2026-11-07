import type { DragEvent } from "react";
import type { BoardLayout } from "../../src/board/ui.js";
import { dropRefusal, moveRefusalIn } from "../../src/ui/index.js";
import type { ColumnProps } from "./column-props.js";

// The drag events of one column as a drop target; `target` says whether the drag may land here.
// `layout` is the shown layout (useBoardLayout) the refusal reads.
export const dropHandlers = (
	props: ColumnProps,
	target: boolean,
	layout: BoardLayout,
) => {
	const { stage } = props.column;
	const { state } = props;
	const { drag } = state;

	return {
		onDragOver: (event: DragEvent) => {
			if (!target) {
				if (drag && stage !== drag.from) {
					state.setRefused(moveRefusalIn(layout, drag.from, stage, drag));
				}

				return;
			}

			event.preventDefault();
			event.dataTransfer.dropEffect = "move";
			state.setOver(stage);
			state.setRefused(null);
		},
		onDragLeave: () => {
			state.setOver((current: string | null) =>
				current === stage ? null : current,
			);
			state.setRefused(null);
		},
		onDrop: (event: DragEvent) => {
			event.preventDefault();

			if (drag && target) {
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
