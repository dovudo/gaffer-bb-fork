import { EffectName, StageName, Tone } from "../../../src/flow/index.js";

// Today's actions per stage (actionsOf before ADR 0024): effect, label, tone.
const FROZEN: Readonly<
	Record<StageName, readonly (readonly [EffectName, string, Tone])[]>
> = {
	[StageName.Backlog]: [
		[EffectName.Plan, "Plan", Tone.Secondary],
		[EffectName.Start, "Start", Tone.Primary],
		[EffectName.Cancel, "Cancel", Tone.Destructive],
	],
	[StageName.Todo]: [
		[EffectName.Start, "Start", Tone.Primary],
		[EffectName.Backlog, "Back to backlog", Tone.Secondary],
		[EffectName.Cancel, "Cancel", Tone.Destructive],
	],
	[StageName.Claiming]: [
		[EffectName.Stop, "Stop", Tone.Secondary],
		[EffectName.Backlog, "Back to backlog", Tone.Secondary],
		[EffectName.Cancel, "Cancel", Tone.Destructive],
	],
	[StageName.Building]: [
		[EffectName.Built, "Agent done → verify", Tone.Secondary],
		[EffectName.Stop, "Stop", Tone.Secondary],
		[EffectName.Backlog, "Back to backlog", Tone.Secondary],
		[EffectName.Cancel, "Cancel", Tone.Destructive],
	],
	[StageName.Verifying]: [
		[EffectName.Stop, "Stop", Tone.Secondary],
		[EffectName.Backlog, "Back to backlog", Tone.Secondary],
		[EffectName.Cancel, "Cancel", Tone.Destructive],
	],
	[StageName.Review]: [
		[EffectName.Approve, "Approve & merge", Tone.Primary],
		[EffectName.Rework, "Request changes", Tone.Secondary],
		[EffectName.Rebuild, "Rebuild with context", Tone.Secondary],
		[EffectName.Stop, "Stop", Tone.Secondary],
		[EffectName.Backlog, "Back to backlog", Tone.Secondary],
		[EffectName.Cancel, "Cancel", Tone.Destructive],
	],
	[StageName.Merging]: [],
	[StageName.Done]: [
		[EffectName.Revert, "Revert", Tone.Destructive],
		[EffectName.Reopen, "Reopen", Tone.Secondary],
	],
	[StageName.NeedsHuman]: [
		[EffectName.Retry, "Try from scratch", Tone.Primary],
		[EffectName.Rebuild, "Rebuild with context", Tone.Secondary],
		[EffectName.Adopt, "Adopt branch", Tone.Secondary],
		[EffectName.MarkMerged, "Mark merged", Tone.Secondary],
		[EffectName.Investigate, "Investigate", Tone.Secondary],
		[EffectName.Cancel, "Cancel", Tone.Destructive],
	],
	[StageName.Canceled]: [[EffectName.Reopen, "Reopen", Tone.Secondary]],
};

export const frozenActions = (stage: StageName) =>
	FROZEN[stage].map(([effect, label, tone]) => ({ effect, label, tone }));

// Today's comments of the move path the Retry and Cancel buttons used (needs_human → todo, → canceled).
export const FROZEN_RETRY_COMMENT = "Try from scratch by You";
export const FROZEN_CANCEL_COMMENT = "Cancel by You";
