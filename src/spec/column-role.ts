// What a board column is for, read from the pinned spec (src/spec/column-roles.ts). Import-free: the board UI
// reads it through src/board/ui.ts and groups columns into lanes by it (src/ui/lanes.ts, ADR 0060).
export enum ColumnRole {
	Backlog = "backlog",
	Queue = "queue",
	// The planner splits a goal into tasks.
	Planning = "planning",
	// Gaffer builds: claim, working directory, builder rounds, and every stage nothing else names.
	Machine = "machine",
	// Gaffer checks the work: the project's checks, the AI review, the evaluator, the approval gate.
	Checking = "checking",
	// The work is on its way into the base branch: a pull request is opened or open, or the merge runs.
	Pr = "pr",
	Waiting = "waiting",
	// Only the owner can move the task on: a stop, a question, a failed check (ADR 0060).
	Attention = "attention",
	// The result is ready and the owner accepts it or sends it back (ADR 0082).
	Review = "review",
	Goal = "goal",
	TerminalDone = "terminal-done",
	TerminalCanceled = "terminal-canceled",
}
