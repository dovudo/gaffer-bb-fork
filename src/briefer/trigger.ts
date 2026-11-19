import { BriefState, type TaskBrief } from "../store/index.js";

// A task as the projection pass saw it, for the briefer.
export type Seen = {
	taskId: string;
	counter: number;
	// The stage calls for a person under the task's pin (Needs you).
	attention: boolean;
	// A stop Gaffer handles by itself (an outage it retries, a conflict it resolves).
	quiet: boolean;
	// An effect runs: the stage is not settled yet.
	busy: boolean;
	// The stage the task is in and why the engine stopped it (core data `reason`), for stopKey.
	stage: string;
	reason: string | null;
};

// What makes a stop: the stage, the stop reason and the open owner questions. A flow migration bumps the
// counter of a task that did not move; its key is the same, so its ready brief stays valid.
export const stopKey = (seen: Seen, openQuestions: readonly number[]) =>
	JSON.stringify([
		seen.stage,
		seen.reason,
		[...openQuestions].sort((a, b) => a - b),
	]);

// One brief per stop of a task under Needs you, unless Gaffer heals the stop by itself.
export const wantsBrief = (seen: Seen) =>
	seen.attention && !seen.quiet && !seen.busy;

// The stop has no brief yet (none at all, or the last one is of an earlier stop).
export const newStop = (seen: Seen, row: TaskBrief | undefined) =>
	wantsBrief(seen) && row?.counter !== seen.counter;

// A queued brief the stop no longer wants (Gaffer heals it by itself now, or it moved on).
export const unwanted = (row: TaskBrief, seen: Seen | undefined) =>
	row.state === BriefState.Queued &&
	(!seen || seen.counter !== row.counter || !wantsBrief(seen));
