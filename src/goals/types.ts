import type { z } from "zod";
import type { goalState } from "./schema.js";

// Where a goal with a branch stands for the board (ADR 0075): its tasks are still running (Goals lane), all are
// done and its pull request waits for the merge (PR / merge lane), the pull request was closed unmerged or the
// branch could not be published (Needs you), or the pull request is merged.
export enum GoalPhase {
	Building = "building",
	Review = "review",
	Closed = "closed",
	Blocked = "blocked",
	Merged = "merged",
}

export type GoalState = z.infer<typeof goalState>;

// A goal's branch as the store keeps it, with its parsed state.
export type GoalRecord = {
	goalId: string;
	branch: string;
	ownerSet: boolean;
	state: GoalState;
};

// The goal a task belongs to, when that goal has a branch: the task starts from, rebases onto and merges into it.
export type GoalBase = {
	goalId: string;
	goalKey: string;
	branch: string;
	// The owner named it (an existing branch may be adopted from the remote).
	ownerSet: boolean;
};

// A task of a goal as the checklist of the goal's pull request lists it.
export type GoalChild = { key: string; title: string; stage: string };
