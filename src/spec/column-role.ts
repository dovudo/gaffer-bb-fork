// What a board column is for, read from the pinned spec (src/spec/column-roles.ts). Import-free: the board UI
// reads it through src/board/ui.ts and groups columns into lanes by it (src/ui/lanes.ts, ADR 0060).
export enum ColumnRole {
	Backlog = "backlog",
	Queue = "queue",
	Machine = "machine",
	Waiting = "waiting",
	Attention = "attention",
	Goal = "goal",
	TerminalDone = "terminal-done",
	TerminalCanceled = "terminal-canceled",
}
