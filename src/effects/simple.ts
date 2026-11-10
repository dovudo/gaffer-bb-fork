import type { Effect, Result } from "gaffer";
import {
	type BoardData,
	hasEvaluation,
	resetEvaluation,
	StageName,
} from "../flow/index.js";
import type { Ports } from "./ports.js";
import { removePlannerCopy, removeReviewCopy } from "./retry-worktree.js";
import { goTo, needsHuman } from "./shared.js";
import type { GotoParams, StopThenParams } from "./types.js";

// A task that reaches done starts the evaluator loop's counters over (ADR 0052).
const finishing = (
	data: BoardData,
	stage: string,
	result: Result<BoardData>,
): Result<BoardData> =>
	(stage === StageName.Done || stage === StageName.Backlog) &&
	(hasEvaluation(data) || data.judgedDone !== undefined)
		? { ...result, data: resetEvaluation }
		: result;

export const gotoEffect = (
	_ports: Ports,
	{ stage }: GotoParams,
): Effect<BoardData> => ({
	run: async ({ task }) => finishing(task.data, stage, goTo(stage)),
});

// Stops the task's threads in a durable `stop threads` step, then goes to the stage.
export const stopThenEffect = (
	ports: Ports,
	{ stage }: StopThenParams,
): Effect<BoardData> => ({
	run: async ({ task, step }) => {
		await step("stop threads", async () => {
			await ports.threads.stopTaskThreads(task.data.taskId);

			return true;
		});

		// A review cut short by the stop leaves its checkout behind.
		await step("remove ai review copy", async (signal) => {
			await removeReviewCopy(ports, task.data, signal);

			return true;
		});

		// A goal canceled while its planner ran leaves the planner's checkout behind.
		await step("remove planner copy", async (signal) => {
			await removePlannerCopy(ports, task.data, signal);

			return true;
		});

		// Handing the task to a person by hand: the card says why it is in needs_human.
		return stage === StageName.NeedsHuman
			? needsHuman("Handed to a person manually: agents stopped")
			: finishing(task.data, stage, goTo(stage));
	},
});
