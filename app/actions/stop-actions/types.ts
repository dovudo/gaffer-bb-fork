import type { Column, LayoutAction } from "../../../src/board/ui.js";
import type { StopChoice, StopTarget } from "../../../src/ui/index.js";

export type { StopChoice, StopTarget };

/**
 * `onStop` returns the error message, or null on success. `stopping` is the server flag. `hiddenEffects` and
 * `actions` pick and face the choices (facedChoices, ADR 0024).
 */
export interface StopActionsProps {
	column: Column;
	hiddenEffects: readonly string[];
	actions: readonly LayoutAction[];
	phase?: string | null;
	stopping: boolean;
	onStop: (to: StopTarget) => Promise<string | null>;
}
