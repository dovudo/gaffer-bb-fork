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

// A move forgets that a person stopped the task and that the queue gave up on it (ADR 0059): moving it again,
// or Start, is the person's word. The data function is added only when there is something to forget.
const released = (data: BoardData, result: Result<BoardData>) => {
	if (data.held === undefined && data.queueError === undefined) {
		return result;
	}

	const before = result.data;

	return {
		...result,
		data: (latest: BoardData) => {
			const { held: _held, queueError: _error, ...rest } = latest;

			return typeof before === "function" ? before(rest) : rest;
		},
	};
};

export const gotoEffect = (
	_ports: Ports,
	{ stage }: GotoParams,
): Effect<BoardData> => ({
	run: async ({ task }) =>
		released(task.data, finishing(task.data, stage, goTo(stage))),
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
		if (stage === StageName.NeedsHuman) {
			return needsHuman("Handed to a person manually: agents stopped");
		}

		// The person stopped the work: the queue must not start it again until a person says so (ADR 0059).
		const result = finishing(task.data, stage, goTo(stage));
		const before = result.data;

		return {
			...result,
			data: (latest: BoardData) => ({
				...(typeof before === "function" ? before(latest) : latest),
				held: true,
			}),
		};
	},
});
