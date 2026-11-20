import type { BoardRow } from "../../src/board/ui.js";
import { cardQuestion, type LaneGroup, LaneId } from "../../src/ui/index.js";
import { AcceptAllButton } from "../attention/index.js";
import { LaneAvg } from "../flow/index.js";
import { BacklogReviewButton } from "../inbox/index.js";
import {
	type SelectionProps,
	ShowMorePill,
	StatusIcon,
} from "../shared/index.js";
import { Row } from "./row.js";

// A row's own stage column (icon and title, kept as is) in the lane; the lane's own when it has none.
const stageOf = (lane: LaneGroup, stage: string) =>
	lane.columns.find((column) => column.stage === stage) ?? lane;

// One lane of the list under its collapsible header.
export const Section = (props: {
	lane: LaneGroup;
	rows: readonly BoardRow[];
	shown: readonly BoardRow[];
	hidden: number;
	open: boolean;
	selected: string | null;
	highlighted: ReadonlySet<string>;
	onToggle: () => void;
	onExpand: () => void;
	onEpic: (key: string) => void;
	onOpen: SelectionProps["onOpen"];
}) => (
	<section aria-label={props.lane.title}>
		<div className="sticky top-0 z-10 flex items-center gap-2 border-b border-border bg-card pr-4">
			<button
				type="button"
				aria-expanded={props.open}
				onClick={props.onToggle}
				className="flex h-8 min-w-0 flex-1 items-center gap-2 px-4 text-left text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				<span
					className={`text-[9px] text-muted-foreground transition-transform ${props.open ? "rotate-90" : ""}`}
				>
					▶
				</span>
				<StatusIcon icon={props.lane.icon} title={props.lane.title} />
				<span>{props.lane.title}</span>
				<span className="text-muted-foreground">{props.rows.length}</span>
				<LaneAvg lane={props.lane.id} />
			</button>
			{props.lane.id === LaneId.NeedsYou && (
				<AcceptAllButton rows={props.rows} />
			)}
			{props.lane.id === LaneId.Backlog && <BacklogReviewButton />}
		</div>
		{props.open &&
			props.shown.map((row) => (
				<Row
					key={row.key}
					row={row}
					stageIcon={stageOf(props.lane, row.stage).icon}
					stageTitle={stageOf(props.lane, row.stage).title}
					selected={row.key === props.selected}
					highlighted={props.highlighted.has(row.key)}
					question={
						props.lane.id === LaneId.NeedsYou ? cardQuestion(row) : null
					}
					onEpic={props.onEpic}
					onOpen={props.onOpen}
				/>
			))}
		{props.open && props.hidden > 0 && (
			<ShowMorePill hidden={props.hidden} onClick={props.onExpand} />
		)}
	</section>
);
