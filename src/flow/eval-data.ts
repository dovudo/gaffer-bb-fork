import type { BoardData } from "./types-data.js";

// The loop's counters back to a fresh task: on done, on a return to backlog and on a manual restart (ADR 0052).
export const resetEvaluation = (data: BoardData): BoardData => {
	const {
		evalRound: _round,
		evalNext: _next,
		evalProgress: _progress,
		evalStalled: _stalled,
		evalMajorDrift: _drift,
		evalPivoted: _pivoted,
		evalCut: _cut,
		waitUntil: _until,
		waitFor: _for,
		...rest
	} = data;

	return rest;
};

// Whether the task carries any of the loop's data (a task that never ran the loop has none).
export const hasEvaluation = (data: BoardData): boolean =>
	Object.keys(data).some(
		(key) => key.startsWith("eval") || key === "waitUntil" || key === "waitFor",
	);
