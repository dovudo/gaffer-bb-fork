import type { FlowSpec } from "./types.js";

// Own keys only: names like `constructor` or `toString` pass the name rules.
export const hasEffect = (spec: FlowSpec, effectName: string): boolean =>
	Object.hasOwn(spec.effects, effectName);

export const hasStage = (spec: FlowSpec, stageId: string): boolean =>
	Object.hasOwn(spec.stages, stageId);
