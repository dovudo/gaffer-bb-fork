import { EffectName, StageName } from "../flow/index.js";
import { BlockKind, type TypedRef } from "./types.js";

// Today's moves: plain goto, stop-then-goto and notes.
export const kanbanMoves = {
	[EffectName.Plan]: {
		block: BlockKind.Goto,
		params: { stage: StageName.Todo },
	},
	[EffectName.Start]: {
		block: BlockKind.Goto,
		params: { stage: StageName.Claiming },
	},
	[EffectName.Reopen]: {
		block: BlockKind.Goto,
		params: { stage: StageName.Todo },
	},
	[EffectName.Built]: {
		block: BlockKind.Goto,
		params: { stage: StageName.Verifying },
	},
	[EffectName.Adopt]: {
		block: BlockKind.Goto,
		params: { stage: StageName.Merging },
	},
	[EffectName.Stop]: {
		block: BlockKind.StopThen,
		params: { stage: StageName.Todo },
	},
	[EffectName.Backlog]: {
		block: BlockKind.StopThen,
		params: { stage: StageName.Backlog },
	},
	[EffectName.Cancel]: {
		block: BlockKind.StopThen,
		params: { stage: StageName.Canceled },
	},
	[EffectName.MarkMerged]: {
		block: BlockKind.Notify,
		params: { body: "marked merged by hand", stage: StageName.Done },
	},
} satisfies Partial<Record<EffectName, TypedRef>>;
