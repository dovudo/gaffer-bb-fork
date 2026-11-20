// GitHub's checks of a pull request in one word: none reported, still running, all green, or one failed.
// Import-free: the board UI reads it (src/board/ui.ts).
export enum ChecksState {
	None = "none",
	Pending = "pending",
	Passing = "passing",
	Failing = "failing",
}
