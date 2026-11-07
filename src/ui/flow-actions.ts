import type { LayoutAction } from "../board/ui.js";

// The spec actions a detail lists under Flow actions: every builtIn=false one, in spec order.
export const flowActions = (actions: readonly LayoutAction[]): LayoutAction[] =>
	actions.filter((action) => !action.builtIn);
