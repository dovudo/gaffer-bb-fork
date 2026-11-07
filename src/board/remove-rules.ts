import { isDeepStrictEqual } from "node:util";
import { kanbanRouted } from "../engine/index.js";
import { EffectName } from "../flow/index.js";
import { type FlowSpec, KANBAN_SPEC } from "../spec/index.js";
import { refOf, stageOf } from "../versions/index.js";

// The pinned stage does what deletion assumes the built-in stage does: the same onEnter block and cancel.
export const keepsBuiltInRules = (spec: FlowSpec, stageId: string) => {
	const pinned = stageOf(spec, stageId);
	const builtIn = stageOf(KANBAN_SPEC, stageId);
	const cancels = (stage: typeof pinned) =>
		stage?.actions.includes(EffectName.Cancel) === true;

	return (
		pinned !== undefined &&
		isDeepStrictEqual(
			refOf(spec, pinned.onEnter),
			refOf(KANBAN_SPEC, builtIn?.onEnter),
		) &&
		cancels(pinned) === cancels(builtIn) &&
		kanbanRouted(spec, stageId, EffectName.Cancel)
	);
};
