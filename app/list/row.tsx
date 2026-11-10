import { memo } from "react";
import type { BoardRow } from "../../src/board/ui.js";
import { LabelChip, type SelectionProps } from "../shared/index.js";
import { EpicChip } from "../task-card/index.js";
import { CycleChip } from "./cycle-chip.js";
import { RowButton } from "./row-button.js";
import { useScrollIfSelected } from "./use-scroll-if-selected.js";

type RowProps = {
	row: BoardRow;
	// The row's column icon and title, from its Section.
	stageIcon: string;
	stageTitle: string;
	selected: boolean;
	highlighted: boolean;
	onEpic: (key: string) => void;
} & Pick<SelectionProps, "onOpen">;

const stateClass = (props: RowProps) => {
	if (props.selected) {
		return "bg-accent";
	}

	return props.highlighted ? "bg-primary/20" : "hover:bg-muted/50";
};

export const Row = memo(function Row(props: RowProps) {
	const { row } = props;
	const ref = useScrollIfSelected(props.selected);

	return (
		<div
			ref={ref}
			data-key={row.key}
			className={`relative flex h-9 cursor-pointer items-center gap-2.5 border-b border-border px-4 text-[13px] transition-colors duration-700 motion-reduce:transition-none ${stateClass(props)}`}
		>
			<RowButton
				row={row}
				stageIcon={props.stageIcon}
				stageTitle={props.stageTitle}
				selected={props.selected}
				onOpen={props.onOpen}
			/>
			<span className="relative flex shrink-0 gap-1">
				<EpicChip row={row} onEpic={props.onEpic} />
				{row.labels.map((label) => (
					<LabelChip key={label} label={label} />
				))}
			</span>
			<CycleChip row={row} />
			{row.ledger && row.ledger.attempt > 0 && (
				<span className="w-8 shrink-0 text-right font-mono text-[11px] text-muted-foreground">
					#{row.ledger.attempt}
				</span>
			)}
		</div>
	);
});
