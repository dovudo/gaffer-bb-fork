import { memo } from "react";
import type { BoardRow } from "../../src/board/ui.js";
import { useScrollIfSelected } from "../list/index.js";
import { LabelChip, type SelectionProps } from "../shared/index.js";
import { EpicChip } from "../task-card/index.js";
import { CardBody } from "./card-body.js";
import { dragStartHandler } from "./card-drag.js";
import { CardMenu } from "./card-menu.js";
import type { DangerFor, Drag, StopHandler } from "./types.js";

type CardProps = {
	row: BoardRow;
	selected: boolean;
	highlighted: boolean;
	draggable: boolean;
	onDragStart: (drag: Drag) => void;
	onDragEnd: () => void;
	onStop: StopHandler;
	danger: DangerFor;
	onEpic: (key: string) => void;
} & Pick<SelectionProps, "onOpen">;

const borderClass = (props: CardProps) =>
	props.selected
		? "border-primary bg-accent"
		: "border-border hover:border-foreground/20";

export const Card = memo(function Card(props: CardProps) {
	const { row } = props;
	const ref = useScrollIfSelected<HTMLElement>(props.selected);

	return (
		<article
			ref={ref}
			data-key={row.key}
			draggable={props.draggable}
			onDragStart={dragStartHandler({
				draggable: props.draggable,
				taskKey: row.key,
				stage: row.stage,
				row,
				onDragStart: props.onDragStart,
			})}
			onDragEnd={props.onDragEnd}
			className={`relative flex flex-col gap-1.5 rounded-md border bg-card p-2.5 text-[13px] transition-shadow duration-700 motion-reduce:transition-none ${props.highlighted ? "ring-2 ring-primary" : ""} ${props.draggable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"} ${borderClass(props)}`}
		>
			<CardBody row={row} selected={props.selected} onOpen={props.onOpen} />
			<div className="absolute right-2 top-2">
				<CardMenu row={row} onStop={props.onStop} danger={props.danger} />
			</div>
			{(row.labels.length > 0 || row.epic || row.progress) && (
				<div className="relative flex flex-wrap gap-1 self-start">
					<EpicChip row={row} onEpic={props.onEpic} />
					{row.labels.map((label) => (
						<LabelChip key={label} label={label} />
					))}
				</div>
			)}
		</article>
	);
});
