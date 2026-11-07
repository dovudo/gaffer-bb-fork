import type { BoardRow } from "../../src/board/ui.js";
import type { SelectionProps } from "../shared/index.js";
import { Section } from "./section.js";
import { useListState } from "./use-list-state.js";

export { useScrollIfSelected } from "./use-scroll-if-selected.js";

// Dense Linear-style list: rows grouped by column under collapsible headers. The selection
// keys (j/k, Enter) the list and the board share live in the shared hotkeys.
export const ListView = (
	props: {
		rows: readonly BoardRow[];
		highlighted: ReadonlySet<string>;
		onEpic: (key: string) => void;
	} & SelectionProps,
) => {
	const list = useListState(props.rows, props);

	if (list.visible.length === 0) {
		return <div className="p-6 text-sm text-muted-foreground">No tasks.</div>;
	}

	return (
		<div className="min-h-0 flex-1 overflow-y-auto">
			{list.visible.map((column) => (
				<Section
					key={column.stage}
					column={column}
					rows={list.rowsOf(column.stage)}
					{...list.shownOf(column.stage)}
					open={list.isOpen(column.stage)}
					selected={props.selected}
					highlighted={props.highlighted}
					onToggle={() => list.toggle(column.stage)}
					onExpand={() => list.expand(column.stage)}
					onEpic={props.onEpic}
					onOpen={props.onOpen}
				/>
			))}
		</div>
	);
};
