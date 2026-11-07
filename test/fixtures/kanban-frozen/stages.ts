import { EffectName, StageName } from "../../../src/flow/index.js";

// Today's stage rules (src/flow/rules.ts STAGES before ADR 0024), as the core registers them.
export const FROZEN_STAGES = {
	[StageName.Backlog]: {
		effects: [EffectName.Plan, EffectName.Start, EffectName.Cancel],
	},
	[StageName.Todo]: {
		effects: [EffectName.Start, EffectName.Backlog, EffectName.Cancel],
	},
	[StageName.Claiming]: {
		onEnter: EffectName.Claim,
		effects: [EffectName.Stop, EffectName.Backlog, EffectName.Cancel],
	},
	[StageName.Building]: {
		onEnter: EffectName.Build,
		effects: [
			EffectName.Built,
			EffectName.Stop,
			EffectName.Backlog,
			EffectName.Cancel,
		],
	},
	[StageName.Verifying]: {
		onEnter: EffectName.Verify,
		effects: [EffectName.Stop, EffectName.Backlog, EffectName.Cancel],
	},
	[StageName.Review]: {
		effects: [
			EffectName.Approve,
			EffectName.Rework,
			EffectName.Rebuild,
			EffectName.Stop,
			EffectName.Backlog,
			EffectName.Cancel,
		],
	},
	[StageName.Merging]: { onEnter: EffectName.Merge, effects: [] },
	[StageName.Done]: { effects: [EffectName.Revert, EffectName.Reopen] },
	[StageName.NeedsHuman]: {
		effects: [
			EffectName.Retry,
			EffectName.Rebuild,
			EffectName.Adopt,
			EffectName.MarkMerged,
			EffectName.Investigate,
			EffectName.Cancel,
		],
	},
	[StageName.Canceled]: { effects: [EffectName.Reopen] },
};
