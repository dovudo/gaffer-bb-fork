import { BlockKind, type StageKeys } from "./types.js";

export const stageKeys = {
	[BlockKind.Goto]: ["stage"],
	[BlockKind.StopThen]: ["stage"],
	// Optional: notify without a stage stays where it is.
	[BlockKind.Notify]: ["stage"],
	[BlockKind.Escalate]: [],
	[BlockKind.Claim]: ["next"],
	[BlockKind.Build]: ["finished"],
	[BlockKind.Verify]: ["pass", "retry"],
	[BlockKind.Approve]: ["merge", "reverify"],
	[BlockKind.Merge]: ["done", "reverify"],
	[BlockKind.Rework]: ["stage"],
	[BlockKind.Rebuild]: ["stage"],
	[BlockKind.Retry]: ["stage"],
	[BlockKind.Investigate]: [],
	[BlockKind.Revert]: ["stage"],
	// Optional fail: without it a failure goes to needs_human.
	[BlockKind.Custom]: ["pass", "fail"],
	[BlockKind.AiReview]: ["pass", "fail"],
	[BlockKind.Workdir]: ["next"],
	[BlockKind.Plan]: ["review"],
	[BlockKind.ApprovePlan]: ["next"],
	[BlockKind.RewritePlan]: ["stage"],
} satisfies StageKeys;
