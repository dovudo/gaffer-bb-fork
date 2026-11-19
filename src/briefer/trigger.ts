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
};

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
