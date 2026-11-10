import type { Effect } from "gaffer";
import { type BoardData, resetEvaluation } from "../flow/index.js";
import { reworkReason } from "../prompt/index.js";
import { CommentKind } from "../store/index.js";
import type { Ports } from "./ports.js";
import type { ReworkParams } from "./types.js";

export const reworkEffect = (
	ports: Ports,
	{ stage }: ReworkParams,
): Effect<BoardData> => ({
	run: async ({ task }) => {
		const latest = ports.store
			.listComments(task.data.taskId)
			.filter((comment) => comment.kind === CommentKind.User)
			.at(-1);
		const reason = reworkReason(latest?.body);

		return {
			// A human asked for changes: the AI review rounds start over for the new cycle.
			data: (current) => ({
				...resetEvaluation(current),
				reason,
				aiReviewRound: null,
			}),
			goto: stage,
		};
	},
});
