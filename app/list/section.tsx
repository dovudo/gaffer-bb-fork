import type { BoardRow, LayoutColumn } from "../../src/board/ui.js";
import {
	type SelectionProps,
	ShowMorePill,
	StatusIcon,
} from "../shared/index.js";
import { Row } from "./row.js";

// One column of the list under its collapsible header.
export const Section = (props: {
	column: LayoutColumn;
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
	<section>
		<button
			type="button"
			aria-expanded={props.open}
			onClick={props.onToggle}
			className="sticky top-0 z-10 flex h-8 w-full items-center gap-2 border-b border-border bg-card px-4 text-left text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
		>
			<span
				className={`text-[9px] text-muted-foreground transition-transform ${props.open ? "rotate-90" : ""}`}
			>
				▶
			</span>
			<StatusIcon icon={props.column.icon} title={props.column.title} />
			<span>{props.column.title}</span>
			<span className="text-muted-foreground">{props.rows.length}</span>
		</button>
		{props.open &&
			props.shown.map((row) => (
				<Row
					key={row.key}
					row={row}
					stageIcon={props.column.icon}
					stageTitle={props.column.title}
					selected={row.key === props.selected}
					highlighted={props.highlighted.has(row.key)}
					onEpic={props.onEpic}
					onOpen={props.onOpen}
				/>
			))}
		{props.open && props.hidden > 0 && (
			<ShowMorePill hidden={props.hidden} onClick={props.onExpand} />
		)}
	</section>
);
