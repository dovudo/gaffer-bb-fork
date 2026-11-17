import type { BoardRow } from "../../src/board/ui.js";

// A goal's progress as a bar and "2 of 15 done". A click shows only this goal's tasks on the board, as the
// "Epic 2/15" chip it replaces did.
export const GoalProgress = (props: {
	goalKey: string;
	progress: NonNullable<BoardRow["progress"]>;
	onEpic: (key: string) => void;
}) => {
	const { done, total } = props.progress;
	const percent = total > 0 ? Math.round((100 * done) / total) : 0;

	return (
		<button
			type="button"
			title="Show only this goal's tasks"
			onClick={() => props.onEpic(props.goalKey)}
			className="relative flex flex-col gap-1 rounded-sm text-left hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
		>
			<span className="block h-1 overflow-hidden rounded-full bg-muted">
				<span
					className="block h-full bg-emerald-500"
					style={{ width: `${percent}%` }}
				/>
			</span>
			<span className="text-[11px] text-muted-foreground">
				{done} of {total} done
			</span>
		</button>
	);
};
