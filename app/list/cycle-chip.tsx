import type { BoardRow } from "../../src/board/ui.js";
import { chipLabel, chipText } from "../../src/ui/index.js";

// "r2/6 · 3/4": the evaluator round and the criteria passed. Only a task in the loop has one. The text is the
// label; the title and the aria-label spell it out.
export const CycleChip = (props: { row: BoardRow }) => {
	const { cycle } = props.row;

	if (!cycle) {
		return null;
	}

	return (
		<span
			role="img"
			aria-label={chipLabel(cycle)}
			title={chipLabel(cycle)}
			className="relative shrink-0 rounded border border-border px-1.5 font-mono text-[11px] leading-4 text-muted-foreground"
		>
			{chipText(cycle)}
		</span>
	);
};
