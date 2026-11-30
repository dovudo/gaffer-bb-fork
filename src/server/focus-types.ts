import type { boardHandlers } from "../board/index.js";
import type { LayoutAction } from "../board/ui.js";

// The board handlers a Focus write reaches, and the task it writes on (ADR 0094).
type Handlers = ReturnType<typeof boardHandlers>;

export type EffectHandlers = Pick<
	Handlers,
	| "approve"
	| "requestChanges"
	| "rebuild"
	| "retry"
	| "cancel"
	| "adopt"
	| "investigate"
	| "markMerged"
	| "stop"
	| "runAction"
>;

export type FocusTask = {
	key: string;
	version: number;
	actions: readonly LayoutAction[];
};
