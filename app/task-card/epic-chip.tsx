import type { BoardRow } from "../../src/board/ui.js";

// The epic a row belongs to (its parent key), or done/total on an epic itself; a click
// filters the board to that epic.
export const EpicChip = (props: {
	row: Pick<BoardRow, "key" | "epic" | "progress">;
	onEpic?: (key: string) => void;
}) => {
	const { row } = props;
	const target = row.progress ? row.key : row.epic;

	if (!target) {
		return null;
	}

	const label = row.progress
		? `${row.progress.done}/${row.progress.total}`
		: target;

	return (
		<button
			type="button"
			title={
				row.progress
					? `Epic progress: ${label}. Show only this epic`
					: `Part of ${target}. Show only this epic`
			}
			onClick={(event) => {
				event.stopPropagation();
				props.onEpic?.(target);
			}}
			className="whitespace-nowrap rounded border border-primary/50 px-1.5 font-mono text-[10.5px] leading-4 text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
		>
			{row.progress ? `Epic ${label}` : target}
		</button>
	);
};
