import { BUTTON_EFFECTS, ButtonId, STOP_EFFECTS } from "../board/ui.js";
import type { StopTarget } from "./types-layout.js";

// False when any of the control's effects is hidden.
export const keepsBuiltIn = (
	hiddenEffects: readonly string[],
	effects: readonly string[],
): boolean => !effects.some((effect) => hiddenEffects.includes(effect));

// keepsBuiltIn over BUTTON_EFFECTS[buttonId].
export const shows = (
	hiddenEffects: readonly string[],
	buttonId: ButtonId,
): boolean => keepsBuiltIn(hiddenEffects, BUTTON_EFFECTS[buttonId]);

export const visibleButtons = (hiddenEffects: readonly string[]): ButtonId[] =>
	Object.values(ButtonId).filter((buttonId) => shows(hiddenEffects, buttonId));

// Whether the stop choice `to` shows: keepsBuiltIn over [STOP_EFFECTS[to]].
export const showsStop = (
	hiddenEffects: readonly string[],
	to: StopTarget,
): boolean => keepsBuiltIn(hiddenEffects, [STOP_EFFECTS[to]]);
