import type { Engine } from "./types.js";
import type { CallResult } from "./types-state.js";

export const CHANGED_CHANNEL = "gaffer-changed";

// The core call fenced on `counter` (ADR 0018), then gaffer-changed; a core refusal answers
// `Gaffer: <effect> rejected (<reason>)`. callUnlocked and checkedCall submit through it.
export const submitFenced = async (
	engine: Engine,
	coreTaskId: string,
	effect: string,
	counter: number,
): Promise<CallResult> => {
	const answer = await engine.core.call(coreTaskId, effect, {
		expectedCounter: counter,
	});

	if (!answer.ok) {
		return {
			ok: false,
			reason: `Gaffer: ${effect} rejected (${answer.reason})`,
		};
	}

	engine.publish(CHANGED_CHANNEL, {});

	return { ok: true };
};
