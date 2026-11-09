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
