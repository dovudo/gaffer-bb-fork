import type { z } from "zod";
import type { verdict } from "./schema.js";

// What the evaluator decides after checking the contract (ADR 0052).
export enum Outcome {
	Done = "done",
	Continue = "continue",
	Wait = "wait",
	Owner = "owner",
}

// Work that no criterion needs: none, a few stray changes, or a break of the out-of-scope list or a gate.
export enum Drift {
	None = "none",
	Minor = "minor",
	Major = "major",
}

export type Verdict = z.infer<typeof verdict>;

// The role of the evaluator thread (`gafferRole` metadata and the thread's preset name) and its one tool.
export const EVALUATOR_PRESET = "evaluator";
export const VERDICT_TOOL = "gaffer_verdict";

// One wait is never longer than this; the evaluator names the next wait when the event is further away.
export const MAX_WAIT_HOURS = 24;

// `next` of a round that moved nothing must start with this once (the forced change of approach).
export const PIVOT_PREFIX = "Different approach required:";

// What the effect tells the tool when it arms a round; the tool cannot see the task's engine data.
// `stalled`, `majorDrift` and `maxRounds` let the tool tell a report that stops the task (ADR 0062).
export type RoundContext = {
	round: number;
	pivoted: boolean;
	stalled?: number | undefined;
	majorDrift?: number | undefined;
	maxRounds?: number | undefined;
};
