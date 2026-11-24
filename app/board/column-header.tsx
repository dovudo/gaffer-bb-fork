import type { ReactNode } from "react";
import { StatusIcon } from "../shared/index.js";

const TITLE_TONE = { amber: "text-amber-500", blue: "text-blue-500" };
const COUNT_TONE = {
	amber: "bg-amber-400/20 text-amber-500",
	blue: "bg-blue-400/20 text-blue-500",
};

// The column's title button; it collapses the column to a narrow strip and back.
export const ColumnHeader = (props: {
	icon: string;
	title: string;
	count: number;
	collapsed: boolean;
	onToggle: () => void;
	// "amber" draws the "Needs you" lane's yellow title and count, "blue" the Review lane's (ADR 0082).
	tone?: "amber" | "blue" | undefined;
	// The muted "avg 2 h" beside the count (ADR 0061).
	extra?: ReactNode;
}) => (
	<button
		type="button"
		aria-expanded={!props.collapsed}
		title={
			props.collapsed ? `Expand ${props.title}` : `Collapse ${props.title}`
		}
		onClick={props.onToggle}
		className={`flex min-w-0 items-center gap-2 rounded-lg text-xs font-medium leading-none hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
			props.collapsed ? "h-full flex-col px-0 py-3" : "h-9 px-3 text-left"
		}`}
	>
		<StatusIcon icon={props.icon} title={props.title} />
		<span
			className={`shrink-0 whitespace-nowrap ${props.collapsed ? "[writing-mode:vertical-rl]" : ""} ${props.tone ? `font-semibold ${TITLE_TONE[props.tone]}` : ""}`}
		>
			{props.title}
		</span>
		<span
			className={
				props.tone
					? `shrink-0 rounded-full px-1.5 py-0.5 text-[11px] ${COUNT_TONE[props.tone]}`
					: "shrink-0 text-muted-foreground"
			}
		>
			{props.count}
		</span>
		{!props.collapsed && props.extra}
	</button>
);
