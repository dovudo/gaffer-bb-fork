// The core keeps flows by name for the whole process.
export const FLOW_NAME = "board";

export enum EffectName {
	Plan = "plan",
	Start = "start",
	Backlog = "backlog",
	Claim = "claim",
	Build = "build",
	Built = "built",
	Verify = "verify",
	Approve = "approve",
	Merge = "merge",
	Rework = "rework",
	Stop = "stop",
	Cancel = "cancel",
	Reopen = "reopen",
	Retry = "retry",
	Rebuild = "rebuild",
	Adopt = "adopt",
	MarkMerged = "markMerged",
	Investigate = "investigate",
	Revert = "revert",
}

export enum StageName {
	Backlog = "backlog",
	Todo = "todo",
	Claiming = "claiming",
	Building = "building",
	Verifying = "verifying",
	Review = "review",
	Merging = "merging",
	Done = "done",
	NeedsHuman = "needs_human",
	Canceled = "canceled",
}

export enum Tone {
	Primary = "primary",
	Secondary = "secondary",
	Destructive = "destructive",
}

// An action as a person sees it; the effect is any spec effect name (ADR 0024).
export type EngineAction = { effect: string; label: string; tone: Tone };

export type VerifyResult = { name: string; ok: boolean; output: string };
