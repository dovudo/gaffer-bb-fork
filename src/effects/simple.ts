import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import type { Ports } from "./ports.js";
import { goTo } from "./shared.js";
import type { GotoParams, StopThenParams } from "./types.js";

export const gotoEffect = (
	_ports: Ports,
	{ stage }: GotoParams,
): Effect<BoardData> => ({
	run: async () => goTo(stage),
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

		return goTo(stage);
	},
});
