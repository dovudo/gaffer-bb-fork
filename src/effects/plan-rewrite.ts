import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { PlanStatus, readRecord, updateRecord } from "../plan/index.js";
import { CommentKind } from "../store/index.js";
import type { Ports } from "./ports.js";
import { needsHuman } from "./shared.js";
import type { RewritePlanParams } from "./types.js";

// The plan goes back to the planner with the person's newest comment; the rejected plan is shown to it.
export const rewritePlanEffect = (
	ports: Ports,
	params: RewritePlanParams,
): Effect<BoardData> => ({
	run: async (run) => {
		const { taskId } = run.task.data;

		if (!readRecord(ports.store, taskId)) {
			return needsHuman("rewritePlan: the task has no plan");
		}

		await run.step("plan: send back", async () => {
			const feedback = ports.store
				.listComments(taskId)
				.filter((comment) => comment.kind === CommentKind.User)
				.at(-1)?.body;

			updateRecord(ports.store, taskId, (current) => ({
				...current,
				round: current.round + 1,
				status: PlanStatus.Planning,
				previous: current.draft ?? current.previous,
				draft: null,
				feedback: feedback ?? "(без комментария)",
				error: null,
			}));

			return true;
		});

		return { goto: params.stage };
	},
});
