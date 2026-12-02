import type { ActivityRow } from "../../src/ui/index.js";
import { useScrollIfSelected } from "../list/index.js";
import { ClampedText, formatTime } from "../shared/index.js";
import { ActorMark, ToneDot } from "./actor-mark.js";

const toneClass = (row: ActivityRow, selected: boolean) => {
	if (row.tone === "bad") {
		return `border-destructive/40 ${selected ? "bg-destructive/20" : "bg-destructive/10 hover:bg-destructive/20"}`;
	}

	const run = row.firstOfRun ? "border-border" : "border-transparent";
	const agent =
		row.actor === "agent" ? "border-l-primary" : "border-l-transparent";

	return `${run} ${agent} ${selected ? "bg-accent" : "hover:bg-muted/50"}`;
};

const textClass = (row: ActivityRow) =>
	row.tone === "bad"
		? "text-destructive"
		: row.comment
			? "text-foreground"
			: "text-muted-foreground";

export const Row = (props: {
	row: ActivityRow;
	selected: boolean;
	onOpen: (taskKey: string) => void;
}) => {
	const { row } = props;
	const scrollRef = useScrollIfSelected<HTMLButtonElement>(props.selected);

	return (
		<button
			ref={scrollRef}
			type="button"
			aria-current={props.selected || undefined}
			onClick={() => props.onOpen(row.taskKey)}
			className={`flex h-9 w-full cursor-pointer items-center gap-2.5 border-l-2 border-t px-4 text-left text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${toneClass(row, props.selected)}`}
		>
			<span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">
				{row.firstOfRun && row.taskKey}
			</span>
			<span className="w-56 shrink-0 truncate">
				{row.firstOfRun && row.title}
			</span>
			<ToneDot tone={row.tone} />
			<ActorMark row={row} />
			<ClampedText
				text={row.text}
				clamp="truncate"
				className={`min-w-0 flex-1 ${textClass(row)}`}
				inControl
			/>
			<span className="w-28 shrink-0 text-right text-xs text-muted-foreground">
				{formatTime(row.at)}
			</span>
		</button>
	);
};
