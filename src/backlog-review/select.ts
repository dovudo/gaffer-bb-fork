import { Stage, type Task } from "../store/index.js";
import { AGE_MS, MAX_TASKS, ReviewMode, WEEK_MS } from "./types.js";

// Whether the automatic review is due: on, no review running, and a week since the last start (or none yet).
export const due = (
	mode: ReviewMode,
	last: number | undefined,
	running: boolean,
	now: number,
) =>
	mode === ReviewMode.Weekly &&
	!running &&
	(last === undefined || now - last >= WEEK_MS);

// The backlog tasks of a project a review looks at: older than a week, not kept by the owner lately and not
// already waiting for the owner's decision; the oldest first, at most MAX_TASKS.
export const candidates = (
	tasks: readonly Task[],
	skip: ReadonlySet<string>,
	now: number,
): Task[] =>
	tasks
		.filter(
			(task) =>
				task.stage === Stage.Backlog &&
				now - Date.parse(task.createdAt) > AGE_MS &&
				!skip.has(task.id),
		)
		.sort(
			(left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt),
		)
		.slice(0, MAX_TASKS);
