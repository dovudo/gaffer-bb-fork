import { EffectName } from "../flow/types.js";
import type { StopEffects } from "./types-buttons.js";

// The effect each stop choice runs; browser-safe, so the stop menu can gate its choices (ADR 0024).
export const STOP_EFFECTS: Readonly<StopEffects> = Object.freeze<StopEffects>({
	todo: EffectName.Stop,
	backlog: EffectName.Backlog,
	canceled: EffectName.Cancel,
});
