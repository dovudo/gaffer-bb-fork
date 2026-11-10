import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { answerReason } from "../prompt/index.js";
import { CommentKind } from "../store/index.js";
import type { Ports } from "./ports.js";
import type { AnswerParams } from "./types.js";

// A person's answer to the builder's question: the newest user comment becomes the reason, and the task
// goes back to building, where build steers the same live thread (a new one only when it is gone). It also
// closes the task's open blocking owner questions with that text (ADR 0057).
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

		// The person's answer also closes the evaluator's blocking questions of the task (ADR 0057), so a task
		// answered through this action is not refused its `done` for a question nobody can answer any more.
		if (latest) {
			ports.store.answerOpenBlocking(task.data.taskId, latest.body);
		}

		return {
			data: (current) => ({ ...current, reason, question: null }),
			goto: stage,
		};
	},
});
