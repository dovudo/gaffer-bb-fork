import { LaneId, laneRefusalIn } from "../../src/ui/index.js";
import { AcceptAllButton } from "../attention/index.js";
import { LaneAvg } from "../flow/index.js";
import { BacklogReviewButton } from "../inbox/index.js";
import { useBoardLayout } from "../shared/index.js";
import { ColumnCards } from "./column-cards.js";
import { dropHandlers } from "./column-drop.js";
import { ColumnHeader } from "./column-header.js";
import type { ColumnProps } from "./column-props.js";

const surfaceClass = (props: ColumnProps, dimmed: boolean) => {
	const width = props.collapsed ? "w-10" : "w-72";
	const frame =
		props.lane.id === LaneId.NeedsYou
			? "border-2 border-amber-400/60 bg-amber-400/5"
			: props.lane.id === LaneId.Review
				? "border-2 border-blue-400/60 bg-blue-400/5"
				: "bg-muted/30";
	const tone =
		props.state.over === props.lane.id ? "bg-accent ring-1 ring-ring" : "";

	return `flex shrink-0 flex-col rounded-lg transition-[opacity,width] ${width} ${dimmed ? "opacity-35" : ""} ${frame} ${tone}`;
};

// The lanes that wait for the owner draw their title and count in colour: Needs you amber, Review blue.
const toneOf = (lane: LaneId) =>
	lane === LaneId.NeedsYou
		? "amber"
		: lane === LaneId.Review
			? "blue"
			: undefined;

// One board lane: a drop target that dims and explains itself while a refused drag hovers. "Needs you"
// keeps its yellow frame and count.
export const BoardColumn = (props: ColumnProps) => {
	const { lane, state } = props;
	const { drag } = state;
	const layout = useBoardLayout();
	const target = state.allowed(lane);
	const own =
		drag !== null && lane.columns.some((column) => column.stage === drag.from);
	const dimmed = drag !== null && !target && !own;

	return (
		<section
			aria-label={lane.title}
			title={
				dimmed && drag
					? (laneRefusalIn(layout, props.lanes, lane, drag.from, drag) ??
						undefined)
					: undefined
			}
			{...dropHandlers(props, target, layout)}
			className={surfaceClass(props, dimmed)}
		>
			<ColumnHeader
				icon={lane.icon}
				title={lane.title}
				count={props.rows.length}
				collapsed={props.collapsed}
				onToggle={props.onToggle}
				tone={toneOf(lane.id)}
				extra={<LaneAvg lane={lane.id} />}
			/>
			{lane.id === LaneId.NeedsYou && !props.collapsed && (
				<div className="flex px-2 pb-1.5 empty:hidden">
					<AcceptAllButton rows={props.rows} />
				</div>
			)}
			{lane.id === LaneId.Backlog && !props.collapsed && (
				<div className="flex px-2 pb-1.5 empty:hidden">
					<BacklogReviewButton />
				</div>
			)}
			{!props.collapsed && <ColumnCards {...props} />}
		</section>
	);
};
