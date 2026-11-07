import { isDeepStrictEqual } from "node:util";
import { type FlowSpec, KANBAN_SPEC } from "../spec/index.js";
import { refOf, stageOf } from "../versions/index.js";

// Whether the spec's `{ block, params }` of the effect equals KANBAN_SPEC's (labels and tones are ignored).
export const sameAsKanban = (spec: FlowSpec, effect: string): boolean => {
	const pinned = refOf(spec, effect);

	return (
		pinned !== undefined &&
		isDeepStrictEqual(pinned, refOf(KANBAN_SPEC, effect))
	);
};

// A kanban button or move: the KANBAN_SPEC stage and the spec stage both list the effect, and
// sameAsKanban holds (ADR 0024).
export const builtIn = (
	spec: FlowSpec,
	stageId: string,
	effect: string,
): boolean =>
	stageOf(KANBAN_SPEC, stageId)?.actions.includes(effect) === true &&
	stageOf(spec, stageId)?.actions.includes(effect) === true &&
	sameAsKanban(spec, effect);

// Whether a closed-enum board move may run `effect` under the pinned spec. True when the pinned stage
// does not list the effect, so the gate answers `not allowed in <stage>`; otherwise true only when the
// pinned effect's `{ block, params }` equals KANBAN_SPEC's (labels and tones are ignored).
// moveEffect asks it at step 2 (ADR 0023); the deletion guard asks it for cancel.
export const kanbanRouted = (
	spec: FlowSpec,
	stageId: string,
	effect: string,
): boolean =>
	!stageOf(spec, stageId)?.actions.includes(effect) ||
	sameAsKanban(spec, effect);
