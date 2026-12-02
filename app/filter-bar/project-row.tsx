import type { Tracker } from "../../src/board/ui.js";
import {
	BadgeTone,
	countsText,
	healthBadge,
	isBbMissing,
	PICKER_MISSING,
} from "../../src/ui/index.js";
import { useProjects } from "../shared/index.js";

const DOT: Record<BadgeTone, string> = {
	[BadgeTone.Ok]: "bg-emerald-500",
	[BadgeTone.Bad]: "bg-destructive",
	[BadgeTone.Warn]: "bg-amber-400",
	[BadgeTone.Muted]: "bg-muted-foreground",
};

// One project in the picker: the tick, its colour, prefix and name, counts, a health dot, and «↗» to its own
// board where a press on the row only narrows the «all projects» board.
export const ProjectRow = (props: {
	tracker: Tracker;
	picked: boolean;
	active: boolean;
	onPick: () => void;
	onOpen?: () => void;
}) => {
	const projects = useProjects();
	const { tracker } = props;
	const badge = healthBadge(tracker.health);

	return (
		<div
			role="option"
			id={`project-opt-${tracker.id}`}
			aria-selected={props.picked}
			title={`bb: ${tracker.projectId}${tracker.machine?.id ? ` · ${tracker.machine.name}` : ""}`}
			tabIndex={-1}
			onClick={props.onPick}
			onKeyDown={(event) => event.key === "Enter" && props.onPick()}
			onMouseDown={(event) => event.preventDefault()}
			className={`flex cursor-pointer items-center gap-2 rounded px-2 py-1 hover:bg-accent ${props.active ? "bg-accent" : ""}`}
		>
			<span aria-hidden className="w-3 text-center">
				{props.picked ? "✓" : ""}
			</span>
			<span
				aria-hidden
				className="size-2.5 shrink-0 rounded-full"
				style={{ backgroundColor: projects.tagOf(tracker.id)?.color }}
			/>
			<span className="font-mono">{tracker.prefix}</span>
			<span className="truncate">
				{tracker.projectName}
				{isBbMissing(tracker) ? ` ${PICKER_MISSING}` : ""}
			</span>
			<span className="ml-auto whitespace-nowrap text-muted-foreground">
				{countsText(projects.counts[tracker.id])}
			</span>
			{badge && (
				<span
					role="img"
					aria-label={badge.label}
					title={badge.tip}
					className={`size-2 shrink-0 rounded-full ${DOT[badge.tone]}`}
				/>
			)}
			{props.onOpen && (
				<button
					type="button"
					title="Открыть доску проекта"
					aria-label={`Открыть доску ${tracker.prefix}`}
					onClick={(event) => {
						event.stopPropagation();
						props.onOpen?.();
					}}
					className="rounded px-1 text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					↗
				</button>
			)}
		</div>
	);
};
