import { DropConfirm } from "./drop-confirm.js";
import { DropStrip } from "./drop-strip.js";
import { Notice } from "./notice.js";
import type { useBoardMove } from "./use-board-move.js";

// The bottom of the board, stacked so nothing overlaps: a drop's confirmation or the drag notice, and below
// them the drop strip while a card is dragged.
export const BoardFooter = (props: {
	move: ReturnType<typeof useBoardMove>;
	strip: Parameters<typeof DropStrip>[0];
}) => {
	const { move } = props;
	const { state } = props.strip;
	const notice = state.refused ?? state.dropNotice;

	return (
		<div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col items-center">
			{move.pending ? (
				<DropConfirm
					key={`${move.pending.key}:${move.pending.to}`}
					copy={move.pending.copy}
					onConfirm={move.confirm}
					onCancel={move.dismiss}
				/>
			) : (
				notice && <Notice text={notice} />
			)}
			<DropStrip {...props.strip} />
		</div>
	);
};
