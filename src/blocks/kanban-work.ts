import { EffectName, StageName } from "../flow/index.js";
import { BlockKind, type TypedRef } from "./types.js";

// Today's work effects: claim, agents, verify, merge and revert.
export const kanbanWork = {
	[EffectName.Claim]: {
		block: BlockKind.Claim,
		params: { next: StageName.Building },
	},
	[EffectName.Build]: {
		block: BlockKind.Build,
		params: { finished: StageName.Verifying },
	},
	[EffectName.Verify]: {
		block: BlockKind.Verify,
		params: { pass: StageName.Review, retry: StageName.Building },
	},
	[EffectName.Approve]: {
		block: BlockKind.Approve,
		params: { merge: StageName.Merging, reverify: StageName.Verifying },
	},
	[EffectName.Merge]: {
		block: BlockKind.Merge,
		params: { done: StageName.Done, reverify: StageName.Verifying },
	},
	[EffectName.Rework]: {
		block: BlockKind.Rework,
		params: { stage: StageName.Building },
	},
	[EffectName.Rebuild]: {
		block: BlockKind.Rebuild,
		params: { stage: StageName.Building },
	},
	[EffectName.Retry]: {
		block: BlockKind.Retry,
		params: { stage: StageName.Claiming },
	},
	[EffectName.Investigate]: { block: BlockKind.Investigate, params: {} },
	[EffectName.Revert]: {
		block: BlockKind.Revert,
		params: { stage: StageName.Todo },
	},
} satisfies Partial<Record<EffectName, TypedRef>>;
