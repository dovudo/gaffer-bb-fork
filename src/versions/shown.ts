import type { FlowSpec } from "../spec/index.js";
import { stageOf } from "./spec-read.js";
import { InternalEffect } from "./types.js";

// The running effect as a person reads it: `enter` is the pinned onEnter or null; displace and repin are null.
export const shownEffectName = (
	spec: FlowSpec,
	stageId: string,
	effectName: string | null,
): string | null => {
	if (effectName === InternalEffect.Enter) {
		return stageOf(spec, stageId)?.onEnter ?? null;
	}

	return effectName === InternalEffect.Displace ||
		effectName === InternalEffect.Repin ||
		effectName === InternalEffect.OverBudget ||
		effectName === InternalEffect.BudgetResume ||
		effectName === InternalEffect.MachineResume
		? null
		: effectName;
};
