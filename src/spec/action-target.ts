import { BlockKind } from "../blocks/index.js";
import { hasEffect } from "./has.js";
import type { FlowSpec } from "./types.js";

const MOVES: readonly string[] = [
	BlockKind.Goto,
	BlockKind.StopThen,
	BlockKind.Notify,
];

// The stage an effect moves a task to: params.stage of a goto, stopThen or notify block; else undefined.
// Board moves (step 3) and board drag targets share this rule (ADR 0023).
export const actionTarget = (
	spec: FlowSpec,
	effect: string,
): string | undefined => {
	const entry = hasEffect(spec, effect) ? spec.effects[effect] : undefined;
	const stage = entry?.params.stage;

	return entry && MOVES.includes(entry.block) && typeof stage === "string"
		? stage
		: undefined;
};
