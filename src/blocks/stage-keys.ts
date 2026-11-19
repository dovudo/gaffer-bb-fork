import { BlockKind, type StageKeys } from "./types.js";

export const stageKeys = {
	[BlockKind.Goto]: ["stage"],
	[BlockKind.StopThen]: ["stage"],
	// Optional: notify without a stage stays where it is.
	[BlockKind.Notify]: ["stage"],
	[BlockKind.Escalate]: [],
	[BlockKind.Ask]: [],
	[BlockKind.Answer]: ["stage"],
	[BlockKind.Claim]: ["next"],
	[BlockKind.Build]: ["finished"],
	[BlockKind.Verify]: ["pass", "retry"],
	[BlockKind.Approve]: ["merge", "reverify"],
	// Optional pr: the stage a delivery-pr task goes to instead of the local merge.
	[BlockKind.Merge]: ["done", "reverify", "pr"],
	[BlockKind.Rework]: ["stage"],
	[BlockKind.Rebuild]: ["stage"],
	[BlockKind.RaiseBudget]: ["stage"],
	[BlockKind.Retry]: ["stage"],
	[BlockKind.Investigate]: [],
	[BlockKind.Revert]: ["stage"],
	// Optional fail: without it a failure goes to needs_human.
	[BlockKind.Custom]: ["pass", "fail"],
	[BlockKind.AiReview]: ["pass", "fail"],
	// Optional wait (a flow without a waiting stage) and plain (where a task without a contract goes).
	[BlockKind.Evaluate]: ["done", "rework", "wait", "human", "plain", "auto"],
	[BlockKind.Wake]: ["stage"],
	[BlockKind.Workdir]: ["next"],
	[BlockKind.OpenPr]: ["open"],
	[BlockKind.CheckPr]: ["done"],
	[BlockKind.ApprovalGate]: ["manual", "auto"],
	[BlockKind.Plan]: ["review"],
	[BlockKind.ApprovePlan]: ["next"],
	[BlockKind.RewritePlan]: ["stage"],
} satisfies StageKeys;
