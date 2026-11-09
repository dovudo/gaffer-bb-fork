import type { Effect, Result } from "gaffer";
import { type BoardData, StageName } from "../flow/index.js";
import type { Settings } from "../settings/index.js";
import {
	budgetReason,
	limitOf,
	overBudget,
	recordTokens,
	taskTokens,
} from "../usage/index.js";
import type { Ports } from "./ports.js";
import { type Run, say } from "./say.js";

// Stages a budget stop leaves alone: a person already has the task, or it is not running.
const NOT_RUNNING: string[] = [
	StageName.NeedsHuman,
	StageName.Done,
	StageName.Canceled,
	StageName.Backlog,
	StageName.Todo,
];

export type BudgetState = { used: number; limit: number | null };

// What the task has spent and what it may: its own limit, else the project's tokenBudget.
export const budgetOf = (
	ports: Pick<Ports, "store">,
	data: BoardData,
	settings: Pick<Settings, "tokenBudget"> | null,
): BudgetState => ({
	used: taskTokens(ports.store, data.taskId),
	limit: limitOf(data.tokenLimit, settings?.tokenBudget ?? null),
});

export const isOver = ({ used, limit }: BudgetState) => overBudget(used, limit);

// Parks the task for a person and remembers the stage to come back to (ADR 0044).
export const budgetStopResult = (
	stage: string,
	used: number,
	limit: number,
): Result<BoardData> => {
	const reason = budgetReason(used, limit);

	return {
		data: (latest) => ({ ...latest, reason, budgetStage: stage }),
		goto: StageName.NeedsHuman,
	};
};

// The engine's internal `overBudget` effect: re-checks under the project key, stops the task's running
// threads, comments and parks the task. A task that is not over (or not running) is left as it is, so a
// duplicate call does nothing; it fires once per excess because needs_human is not a running stage.
export const overBudgetEffect = (ports: Ports): Effect<BoardData> => ({
	run: async (run) => {
		const { data, stageName } = run.task;

		if (NOT_RUNNING.includes(stageName)) {
			return {};
		}

		let settings: Settings | null = null;

		try {
			settings = ports.settings(data.taskId);
		} catch {
			settings = null;
		}

		const state = budgetOf(ports, data, settings);

		if (state.limit === null || !isOver(state)) {
			return {};
		}

		const { used, limit } = state;

		await run.step("stop threads", async () => {
			await ports.threads.stopTaskThreads(data.taskId);

			return true;
		});
		await say(
			ports,
			run,
			`${budgetReason(used, limit)}. The task threads were stopped`,
		);

		return budgetStopResult(stageName, used, limit);
	},
});

// For an effect that just watched an agent turn end (the AI review, a build that finished before the idle
// event could be seen): keeps the thread's total, then parks the task when it is over budget. The steps make
// a replay repeat neither the stop nor the comment. null means carry on.
export const stopIfOver = async (
	ports: Ports,
	run: Run,
	settings: Settings,
	threadId: string,
): Promise<Result<BoardData> | null> => {
	// Its own step name: the AI review has already kept the reviewer's total under `tokens: <thread>`, and the
	// core rejects a step name used twice in one effect. Reading the total again is harmless (it keeps the maximum).
	await run.step(`budget: tokens ${threadId}`, () =>
		recordTokens(ports, threadId),
	);
	const state = budgetOf(ports, run.task.data, settings);

	if (state.limit === null || !isOver(state)) {
		return null;
	}

	const { used, limit } = state;

	await run.step("stop threads", async () => {
		await ports.threads.stopTaskThreads(run.task.data.taskId);

		return true;
	});
	await say(
		ports,
		run,
		`${budgetReason(used, limit)}. The task threads were stopped`,
	);

	return budgetStopResult(run.task.stageName, used, limit);
};
