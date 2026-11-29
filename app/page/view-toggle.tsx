import type { ReactNode } from "react";
import { VIEW_ORDER, VIEWS, type View, viewKey } from "../../src/ui/index.js";
import {
	ActivityIcon,
	BoardIcon,
	FocusIcon,
	ListIcon,
} from "../shared/index.js";

// Every view needs its icon: a new view fails the type check until it has one here and in VIEW_ORDER.
const ICON: Record<View, ReactNode> = {
	focus: <FocusIcon />,
	board: <BoardIcon />,
	list: <ListIcon />,
	activity: <ActivityIcon />,
};

// The view switch as icons (ADR 0090); the shown view also names itself, every button names its shortcut letter.
export const ViewToggle = (props: {
	view: View;
	disabled: boolean;
	onPick: (view: View) => void;
}) => (
	<fieldset
		aria-label="View"
		className="flex shrink-0 rounded-md border border-border p-0.5"
	>
		{VIEW_ORDER.map((item) => {
			const key = viewKey(item);
			const active = props.view === item;

			return (
				<button
					key={item}
					type="button"
					aria-pressed={active}
					aria-label={VIEWS[item]}
					title={key ? `${VIEWS[item]} (${key})` : VIEWS[item]}
					disabled={props.disabled}
					onClick={() => props.onPick(item)}
					className={`inline-flex h-6 items-center gap-1 rounded px-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"}`}
				>
					{ICON[item]}
					{active && <span aria-hidden>{VIEWS[item]}</span>}
				</button>
			);
		})}
	</fieldset>
);
