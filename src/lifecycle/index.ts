import { escalateWaiting } from "../autonomy/index.js";
import { LiveStatus, REFERENCE_PRESET } from "../store/index.js";
import { afterAgentTurn } from "./budget.js";
import { submitOnIdle } from "./complete.js";
import { mirrorReply } from "./reply.js";
import { cutLongRound } from "./round.js";
import type { Lifecycle } from "./types.js";

export { RUNNING as RUNNING_STAGES } from "./budget.js";
export { cutLongRound } from "./round.js";
export type { Lifecycle } from "./types.js";

const setStatus = (
	lifecycle: Lifecycle,
	threadId: string,
	status: LiveStatus,
) => {
	// A reference thread belongs to the user: they may continue it by hand, and that must not make it "running" for Gaffer.
	if (lifecycle.store.getThread(threadId)?.presetName === REFERENCE_PRESET) {
		return;
	}

	lifecycle.store.setLiveStatus(threadId, status);
};

const finish = async (
	lifecycle: Lifecycle,
	threadId: string,
	status: LiveStatus,
) => {
	setStatus(lifecycle, threadId, status);

	try {
		await mirrorReply(lifecycle, threadId);
	} catch (error) {
		lifecycle.warn(`reply on ${status} ${threadId}: ${String(error)}`);
	}

	try {
		// Over the task's token budget: the engine parks it, so this turn does not complete the stage.
		if (await afterAgentTurn(lifecycle, threadId)) {
			return;
		}
	} catch (error) {
		lifecycle.warn(`token budget on ${status} ${threadId}: ${String(error)}`);
	}

	try {
		// The turn is over: a round that used more than its slice is marked, so the evaluator is told.
		await cutLongRound(lifecycle, threadId, false);
	} catch (error) {
		lifecycle.warn(`round limit on ${status} ${threadId}: ${String(error)}`);
	}

	try {
		await submitOnIdle(lifecycle, threadId);
	} catch (error) {
		lifecycle.warn(`submit on ${status} ${threadId}: ${String(error)}`);
	}
};

// Handlers for bb's thread events, keyed by the thread id.
export const lifecycleHandlers = (lifecycle: Lifecycle) => ({
	active: (threadId: string) =>
		setStatus(lifecycle, threadId, LiveStatus.Working),
	deleted: (threadId: string) =>
		setStatus(lifecycle, threadId, LiveStatus.Completed),
	idle: (threadId: string) => finish(lifecycle, threadId, LiveStatus.Idle),
	// A running builder thread over its round's token slice is stopped and its round goes to the evaluator (ADR 0052).
	round: (threadId: string) => cutLongRound(lifecycle, threadId, true),
	// A failed build thread also ends the build: verify decides what is left.
	failed: (threadId: string) => finish(lifecycle, threadId, LiveStatus.Failed),
	// A pending interaction in a builder thread parks its task for a person (ADR 0045).
	waiting: async (threadId: string, text: string | null) => {
		try {
			await escalateWaiting(lifecycle, threadId, text);
		} catch (error) {
			lifecycle.warn(`pending interaction of ${threadId}: ${String(error)}`);
		}
	},
});
