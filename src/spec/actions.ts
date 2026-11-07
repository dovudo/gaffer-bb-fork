import { type EngineAction, Tone } from "../flow/index.js";
import { hasEffect, hasStage } from "./has.js";
import { labelIn } from "./label.js";
import type { FlowSpec } from "./types.js";

// The stage's actions in spec order with their spec labels and tones (no tone is secondary);
// none for a stage the spec lacks.
export const specActions = (
	spec: FlowSpec,
	stageId: string,
): EngineAction[] => {
	const actions = hasStage(spec, stageId)
		? (spec.stages[stageId]?.actions ?? [])
		: [];

	return actions.map((effect) => ({
		effect,
		label: labelIn(spec, effect),
		tone:
			(hasEffect(spec, effect) ? spec.effects[effect]?.tone : undefined) ??
			Tone.Secondary,
	}));
};
