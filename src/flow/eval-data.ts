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
		judgedDone: _done,
		waitUntil: _until,
		waitFor: _for,
		waitCount: _count,
		preCheck: _check,
		...rest
	} = data;

	return rest;
};

// Whether the task carries any of the loop's data (a task that never ran the loop has none).
export const hasEvaluation = (data: BoardData): boolean =>
	Object.keys(data).some(
		(key) =>
			key.startsWith("eval") ||
			key === "waitUntil" ||
			key === "waitFor" ||
			key === "waitCount",
	);

// What the builder is told when a wait is over (ADR 0053); a wait always has `waitFor`, a stale one may not.
export const waitOverText = (waitFor: string | null | undefined): string =>
	`The wait is over: check ${waitFor || "the criteria still open"}, update PROGRESS.md.`;
