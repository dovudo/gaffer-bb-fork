import type { FlowSpec, SpecEffect } from "../spec/index.js";

// Own keys only, as src/spec checks names: `constructor` is not a stage or an effect.
export const stageOf = (
	spec: FlowSpec,
	stageId: string,
): FlowSpec["stages"][string] | undefined =>
	Object.hasOwn(spec.stages, stageId) ? spec.stages[stageId] : undefined;

export const effectOf = (
	spec: FlowSpec,
	effectName: string,
): SpecEffect | undefined =>
	Object.hasOwn(spec.effects, effectName)
		? spec.effects[effectName]
		: undefined;

// The block reference of an effect, without its label and tone; undefined when the spec lacks it.
export const refOf = (spec: FlowSpec, effectName: string | undefined) => {
	const entry =
		effectName === undefined ? undefined : effectOf(spec, effectName);

	return entry && { block: entry.block, params: entry.params };
};
