import { BlockKind } from "../blocks/index.js";
import type { FlowSpec } from "../spec/index.js";
import { refOf, stageOf } from "../versions/index.js";
import { builtIn } from "./move-guard.js";
import { ActionKind } from "./types-action.js";

// Missing when the stage does not list the effect, BuiltIn when builtIn holds, NeedsComment for a
// rework block, else Plain.
export const actionKind = (
	spec: FlowSpec,
	stageId: string,
	effect: string,
): ActionKind => {
	if (!stageOf(spec, stageId)?.actions.includes(effect)) {
		return ActionKind.Missing;
	}

	if (builtIn(spec, stageId, effect)) {
		return ActionKind.BuiltIn;
	}

	const block = refOf(spec, effect)?.block;

	return block === BlockKind.Rework || block === BlockKind.RewritePlan
		? ActionKind.NeedsComment
		: ActionKind.Plain;
};
