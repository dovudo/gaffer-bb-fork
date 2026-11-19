import type { Effect } from "gaffer";
import { type BoardData, resetEvaluation } from "../flow/index.js";
import { rebuildReason } from "../prompt/index.js";
import type { Settings } from "../settings/index.js";
import { raisedLimit } from "../usage/index.js";
import { budgetOf } from "./budget.js";
import type { Ports } from "./ports.js";
import { say } from "./say.js";
import type { RaiseBudgetParams } from "./types.js";

const settingsOf = (ports: Ports, taskId: string): Settings | null => {
	try {
		return ports.settings(taskId);
	} catch {
		return null;
	}
};

// "Raise the budget and continue" (ADR 0070): for a task the token budget stopped, sets the task's own limit
// (data.tokenLimit; the project's budget stays) to raisedLimit, says the new number, then rebuilds like
// `rebuild`. A task the budget did not stop stays where it is.
export const raiseBudgetEffect = (
	ports: Ports,
	{ stage }: RaiseBudgetParams,
): Effect<BoardData> => ({
	run: async (run) => {
		const { data } = run.task;

		if (!data.budgetStage) {
			await say(
				ports,
				run,
				"the token budget did not stop this task; its budget stays as it is",
			);

			return {};
		}

		// One durable read, so a replay says and writes the same number.
		const { used, limit } = await run.step("budget", async () =>
			budgetOf(ports, data, settingsOf(ports, data.taskId)),
		);
		const raised = raisedLimit(used, limit);
		const reason = rebuildReason(data.reason);

		await say(
			ports,
			run,
			`raised this task's token budget to ${raised} tokens (it used ${used} of ${limit ?? "no limit"}); rebuilding`,
		);

		return {
			data: ({ budgetStage: _stopped, ...current }) => ({
				...resetEvaluation(current),
				tokenLimit: raised,
				reason,
				attempts: 0,
				aiReviewRound: null,
			}),
			goto: stage,
		};
	},
});
