import { memo } from "react";
import type { BoardRow } from "../../src/board/ui.js";
import { cardQuestionFull, needsYou } from "../../src/ui/index.js";
import { LinearChip } from "../inbox/index.js";
import { useScrollIfSelected } from "../list/index.js";
import { ReturnNotice, ReviewStrip } from "../review/index.js";
import {
	ClampedText,
	LabelChip,
	PrChip,
	type SelectionProps,
	useProjects,
} from "../shared/index.js";
import { EpicChip } from "../task-card/index.js";
import { CardBody } from "./card-body.js";
import { dragStartHandler } from "./card-drag.js";
import { CardMenu } from "./card-menu.js";
import { GoalProgress } from "./goal-progress.js";
import { GoalSpend } from "./goal-spend.js";
import { GoalTasks } from "./goal-tasks.js";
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
	// The title of the card's own stage, set in a lane that holds several stages.
	stageChip?: string | null;
	// In the Needs you lane: the one-line question (Russian) that replaces the stage chip.
	question?: string | null;
	// In the Review lane: the marks, the recommendation and the two answers (ADR 0082).
	reviewing?: boolean;
} & Pick<SelectionProps, "onOpen">;

const borderClass = (props: CardProps) => {
	if (props.selected) {
		return "border-primary bg-accent";
	}

	// A card that waits on a person stands out (src/ui/needs-you.ts).
	return needsYou(props.row)
		? "border-amber-400/70 bg-amber-400/5 hover:border-amber-400"
		: "border-border hover:border-foreground/20";
};

export const Card = memo(function Card(props: CardProps) {
	const { row } = props;
	const ref = useScrollIfSelected<HTMLElement>(props.selected);
	const chip = props.question ? null : props.stageChip;
	const projects = useProjects();
	// On the "all projects" board the card's left edge takes its project's colour.
	const tag = projects.all ? projects.tagOf(row.tracker) : undefined;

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
				hermesCard: row.hermes !== undefined,
				onDragStart: props.onDragStart,
			})}
			onDragEnd={props.onDragEnd}
			style={
				tag ? { borderLeftColor: tag.color, borderLeftWidth: 4 } : undefined
			}
			className={`relative flex flex-col gap-1.5 rounded-md border bg-card p-2.5 text-[13px] transition-shadow duration-700 motion-reduce:transition-none ${props.highlighted ? "ring-2 ring-primary" : ""} ${props.draggable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"} ${borderClass(props)}`}
		>
			<CardBody
				row={row}
				tag={tag}
				selected={props.selected}
				onOpen={props.onOpen}
			/>
			<div className="absolute right-2 top-2">
				<CardMenu row={row} onStop={props.onStop} danger={props.danger} />
			</div>
			{row.progress && (
				<>
					<GoalProgress
						goalKey={row.key}
						progress={row.progress}
						onEpic={props.onEpic}
					/>
					{row.goalSpend && <GoalSpend spend={row.goalSpend} />}
					<GoalTasks goalKey={row.key} onOpen={props.onOpen} />
				</>
			)}
			{props.question && (
				<ClampedText
					text={props.question}
					full={cardQuestionFull(row)}
					clamp="line-clamp-2"
					className="rounded bg-amber-400/10 px-1.5 py-1 text-[12px] font-medium text-amber-600"
					title={props.stageChip ?? undefined}
				/>
			)}
			{props.reviewing && <ReviewStrip row={row} onOpen={props.onOpen} />}
			{!props.reviewing && <ReturnNotice row={row} />}
			{(chip || row.labels.length > 0 || row.epic || row.pr || row.linear) && (
				<div className="relative flex flex-wrap gap-1 self-start">
					{chip && (
						<span className="rounded bg-muted px-1.5 text-[11px] text-muted-foreground">
							{chip}
						</span>
					)}
					{row.pr && <PrChip pr={row.pr} />}
					{row.linear && <LinearChip linear={row.linear} />}
					{/* A goal shows its progress above; the chip names the goal a task belongs to. */}
					{!row.progress && <EpicChip row={row} onEpic={props.onEpic} />}
					{row.labels.map((label) => (
						<LabelChip key={label} label={label} />
					))}
				</div>
			)}
		</article>
	);
});
