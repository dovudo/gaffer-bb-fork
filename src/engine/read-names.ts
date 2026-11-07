import type { EngineAction } from "../flow/index.js";
import { specActions } from "../spec/index.js";
import {
	InternalEffect,
	type Pinned,
	shownEffectName,
} from "../versions/index.js";

const INTERNAL: (string | null)[] = Object.values(InternalEffect);

// The pinned stage's actions in spec order with their spec labels and tones (ADR 0024); none for an
// unreadable pin.
export const pinnedActions = (
	pinned: Pinned,
	stageId: string,
): EngineAction[] => (pinned.ok ? specActions(pinned.spec, stageId) : []);

// The running effect as readState shows it (shownEffectName); internal names never show.
export const runningName = (
	pinned: Pinned,
	stageId: string,
	effectName: string | null,
): string | null => {
	if (pinned.ok) {
		return shownEffectName(pinned.spec, stageId, effectName);
	}

	return INTERNAL.includes(effectName) ? null : effectName;
};
