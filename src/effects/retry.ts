import type { Effect } from "gaffer";
import { type BoardData, resetEvaluation } from "../flow/index.js";
import type { Ports } from "./ports.js";
import { removeWorktree } from "./retry-worktree.js";
import { say } from "./say.js";
import type { RetryParams } from "./types.js";

// Starts over: stops the agents, drops the worktree and the build state, then claims again.
export const retryEffect = (
	ports: Ports,
	{ stage }: RetryParams,
): Effect<BoardData> => ({
	run: async (run) => {
		const { data } = run.task;

		await run.step("stop threads", async () => {
			await ports.threads.stopTaskThreads(data.taskId);

			return true;
		});

		const failure = await run.step("remove worktree", (signal) =>
			removeWorktree(ports, data, signal),
		);

		if (failure) {
			await say(ports, run, `worktree remove failed: ${failure}`);
		}

		return {
			data: ({ threadId: _threadId, budgetStage: _stopped, ...rest }) => ({
				...resetEvaluation(rest),
				reason: null,
				review: null,
				attempts: 0,
				aiReviewRound: null,
			}),
			goto: stage,
		};
	},
});
