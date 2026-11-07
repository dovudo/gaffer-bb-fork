import { EffectName, StageName } from "../../../src/flow/index.js";

// Today's board move effects (effectForMove before ADR 0023), by from stage and target stage.
export const FROZEN_MOVE_EFFECTS: Readonly<
	Record<StageName, Partial<Record<StageName, EffectName>>>
> = {
	[StageName.Backlog]: {
		[StageName.Todo]: EffectName.Plan,
		[StageName.Claiming]: EffectName.Start,
		[StageName.Building]: EffectName.Start,
		[StageName.Verifying]: EffectName.Start,
		[StageName.Canceled]: EffectName.Cancel,
	},
	[StageName.Todo]: {
		[StageName.Backlog]: EffectName.Backlog,
		[StageName.Claiming]: EffectName.Start,
		[StageName.Building]: EffectName.Start,
		[StageName.Verifying]: EffectName.Start,
		[StageName.Canceled]: EffectName.Cancel,
	},
	[StageName.Claiming]: {
		[StageName.Backlog]: EffectName.Backlog,
		[StageName.Todo]: EffectName.Stop,
		[StageName.Canceled]: EffectName.Cancel,
	},
	[StageName.Building]: {
		[StageName.Backlog]: EffectName.Backlog,
		[StageName.Todo]: EffectName.Stop,
		[StageName.Verifying]: EffectName.Built,
		[StageName.Canceled]: EffectName.Cancel,
	},
	[StageName.Verifying]: {
		[StageName.Backlog]: EffectName.Backlog,
		[StageName.Todo]: EffectName.Stop,
		[StageName.Canceled]: EffectName.Cancel,
	},
	[StageName.Review]: {
		[StageName.Backlog]: EffectName.Backlog,
		[StageName.Todo]: EffectName.Stop,
		[StageName.Claiming]: EffectName.Rework,
		[StageName.Building]: EffectName.Rework,
		[StageName.Verifying]: EffectName.Rework,
		[StageName.Merging]: EffectName.Approve,
		[StageName.Done]: EffectName.Approve,
		[StageName.Canceled]: EffectName.Cancel,
	},
	[StageName.Merging]: {},
	[StageName.NeedsHuman]: {
		[StageName.Todo]: EffectName.Retry,
		[StageName.Claiming]: EffectName.Rebuild,
		[StageName.Building]: EffectName.Rebuild,
		[StageName.Verifying]: EffectName.Rebuild,
		[StageName.Done]: EffectName.MarkMerged,
		[StageName.Canceled]: EffectName.Cancel,
	},
	[StageName.Done]: { [StageName.Todo]: EffectName.Reopen },
	[StageName.Canceled]: { [StageName.Todo]: EffectName.Reopen },
};
