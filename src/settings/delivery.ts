// How an approved task reaches the base branch (ADR 0042).
export enum Delivery {
	Merge = "merge",
	Pr = "pr",
}

// Whether green checks and a passed AI review skip the manual approval.
export enum AutoApprove {
	Off = "off",
	WhenGreen = "when-green",
}

// How a goal with a branch reaches the base (ADR 0075): `local` keeps the goal's branch on the project's machine;
// `pr` pushes it and keeps one draft pull request per goal.
export enum GoalDelivery {
	Local = "local",
	Pr = "pr",
}

// How `gh pr merge` merges a goal's pull request when the owner presses «Слить сейчас».
export enum MergeMethod {
	Merge = "merge",
	Squash = "squash",
	Rebase = "rebase",
}
