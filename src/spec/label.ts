import { hasEffect } from "./has.js";
import { KANBAN_SPEC } from "./kanban.js";
import type { FlowSpec } from "./types.js";

// The effect's label: own keys of spec.effects, then KANBAN_SPEC.effects, else the effect name.
export const labelIn = (spec: FlowSpec, effect: string): string => {
	const owner = [spec, KANBAN_SPEC].find((candidate) =>
		hasEffect(candidate, effect),
	);

	return owner?.effects[effect]?.label ?? effect;
};
