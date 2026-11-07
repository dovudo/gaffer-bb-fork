// How a person may drag a card out of a column: always, only by stopping the work, or never.
// Import-free: the board UI reads it through src/board/ui.ts (ADR 0022).
export enum DragRule {
	Free = "free",
	Stop = "stop",
	Locked = "locked",
}
