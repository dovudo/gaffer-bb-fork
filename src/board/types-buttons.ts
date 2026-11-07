import type { EffectName } from "../flow/types.js";
import type { ButtonId } from "./button-effects.js";

// Types of the browser-safe button tables (ADR 0024); only `import type` lines, so src/board/ui.ts may
// re-export them. Tuples, so single-effect entries index without undefined.
export interface ButtonEffects {
	[ButtonId.Approve]: readonly [EffectName.Approve];
	[ButtonId.Retry]: readonly [EffectName.Retry];
	[ButtonId.Rebuild]: readonly [EffectName.Rebuild];
	[ButtonId.Investigate]: readonly [EffectName.Investigate];
	[ButtonId.MarkMerged]: readonly [EffectName.MarkMerged];
	[ButtonId.Revert]: readonly [EffectName.Revert];
	[ButtonId.Cancel]: readonly [EffectName.Cancel];
	[ButtonId.Adopt]: readonly [EffectName.Adopt];
	[ButtonId.ResolveConflicts]: readonly [EffectName.Rebuild];
	[ButtonId.Release]: readonly [EffectName.Stop, EffectName.Backlog];
	[ButtonId.RequestChanges]: readonly [EffectName.Rework];
}

// The effect each stop choice runs, keyed like stopInput.to.
export interface StopEffects {
	todo: EffectName.Stop;
	backlog: EffectName.Backlog;
	canceled: EffectName.Cancel;
}
