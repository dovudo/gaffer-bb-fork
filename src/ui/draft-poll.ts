import { DraftState, type FlowDraft } from "../board/ui.js";

// Idle flowDraft results in a row after which the app stops polling (ADR 0027).
export const IDLE_POLLS = 3;

// One more for an idle Running result; 0 for any other.
export const nextIdleStreak = (result: FlowDraft, streak: number): number =>
	result.state === DraftState.Running && result.idle ? streak + 1 : 0;

// Running below IDLE_POLLS idle results; never after Done or Failed.
export const keepPolling = (result: FlowDraft, streak: number): boolean =>
	result.state === DraftState.Running && streak < IDLE_POLLS;

// Running stopped on idle, or Failed with retry.
export const canRecheck = (result: FlowDraft, streak: number): boolean => {
	if (result.state === DraftState.Running) {
		return streak >= IDLE_POLLS;
	}

	return result.state === DraftState.Failed && result.retry;
};
