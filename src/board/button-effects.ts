import { EffectName } from "../flow/types.js";
import type { ButtonEffects } from "./types-buttons.js";

// Every hard-coded board control that runs an effect (ADR 0024). Each value is also the control's
// RPC method name (ADR 0025), so the app calls rpc.call(ButtonId.X, …); string enum members fit the
// contract's literal method keys, and button-dispatch.test.ts checks each id is a boardHandlers key
// that sends BUTTON_EFFECTS[id].
export enum ButtonId {
	Approve = "approve",
	Retry = "retry",
	Rebuild = "rebuild",
	Investigate = "investigate",
	MarkMerged = "markMerged",
	Revert = "revert",
	Cancel = "cancel",
	Adopt = "adopt",
	ResolveConflicts = "resolveConflicts",
	Release = "release",
	RequestChanges = "requestChanges",
}

// The effects a control runs; it shows only when none of them is hidden.
export const BUTTON_EFFECTS: Readonly<ButtonEffects> =
	Object.freeze<ButtonEffects>({
		[ButtonId.Approve]: [EffectName.Approve],
		[ButtonId.Retry]: [EffectName.Retry],
		[ButtonId.Rebuild]: [EffectName.Rebuild],
		[ButtonId.Investigate]: [EffectName.Investigate],
		[ButtonId.MarkMerged]: [EffectName.MarkMerged],
		[ButtonId.Revert]: [EffectName.Revert],
		[ButtonId.Cancel]: [EffectName.Cancel],
		[ButtonId.Adopt]: [EffectName.Adopt],
		[ButtonId.ResolveConflicts]: [EffectName.Rebuild],
		[ButtonId.Release]: [EffectName.Stop, EffectName.Backlog],
		[ButtonId.RequestChanges]: [EffectName.Rework],
	});
