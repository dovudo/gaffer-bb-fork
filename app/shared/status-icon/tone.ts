import { Column } from "../../../src/board/ui.js";

// Status hues as theme-aware classes; the shared tokens have no success or warning colour.
export const COLUMN_TONE: Record<Column, string> = {
	[Column.Backlog]: "text-muted-foreground/70",
	[Column.Todo]: "text-foreground",
	[Column.Claiming]: "text-amber-300",
	[Column.Building]: "text-amber-400",
	[Column.Verifying]: "text-primary",
	[Column.Review]: "text-violet-400",
	[Column.Merging]: "text-sky-400",
	[Column.NeedsHuman]: "text-destructive",
	[Column.Done]: "text-emerald-500",
	[Column.Canceled]: "text-muted-foreground/70",
};
