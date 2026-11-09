import { BlockKind } from "../blocks/index.js";
import type { FlowSpec } from "../spec/index.js";
import { refOf, stageOf } from "../versions/index.js";
import { builtIn } from "./move-guard.js";
import { ActionKind } from "./types-action.js";

// The blocks a person feeds with a comment: a change request, or the answer to the builder's question.
const NEEDS_COMMENT: (BlockKind | undefined)[] = [
	BlockKind.Rework,
	BlockKind.Answer,
];

// Missing when the stage does not list the effect, BuiltIn when builtIn holds, NeedsComment for a
// rework or answer block, else Plain.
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

	return NEEDS_COMMENT.includes(refOf(spec, effect)?.block)
		? ActionKind.NeedsComment
		: ActionKind.Plain;
};
