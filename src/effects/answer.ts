import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { answerReason } from "../prompt/index.js";
import { CommentKind } from "../store/index.js";
import type { Ports } from "./ports.js";
import type { AnswerParams } from "./types.js";

// A person's answer to the builder's question: the newest user comment becomes the reason, and the task
// goes back to building, where build steers the same live thread (a new one only when it is gone).
export const answerEffect = (
	ports: Ports,
	{ stage }: AnswerParams,
): Effect<BoardData> => ({
	run: async ({ task }) => {
		const latest = ports.store
			.listComments(task.data.taskId)
			.filter((comment) => comment.kind === CommentKind.User)
			.at(-1);
		const reason = answerReason(latest?.body ?? "continue");

		return {
			data: (current) => ({ ...current, reason, question: null }),
			goto: stage,
		};
	},
});
