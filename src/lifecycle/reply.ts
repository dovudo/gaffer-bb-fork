import { CHANGED_CHANNEL } from "../engine/index.js";
import { CommentKind } from "../store/index.js";
import type { Lifecycle } from "./types.js";

export const REPLY_LIMIT = 6000;
// The toast channel of the projection; the app plays its "agent replied" notice on status "reply".
export const STATUS_CHANNEL = "gaffer-task-status";

const clip = (text: string) =>
	text.length > REPLY_LIMIT
		? `${text.slice(0, REPLY_LIMIT)}… [cut: ${text.length - REPLY_LIMIT} more chars, see the thread]`
		: text;

// A person's comment went to this thread (board/comment.ts) and its turn is over: copy the thread's
// answer to the task's comments, once, so the person reads it where they asked. An empty answer or a
// failed read leaves a short pointer to the thread instead of nothing.
export const mirrorReply = async (
	lifecycle: Lifecycle,
	threadId: string,
): Promise<void> => {
	const taskId = lifecycle.store.takeReply(threadId);
	const task = taskId && lifecycle.store.getTaskById(taskId);

	if (!task) {
		return;
	}

	const output = await lifecycle.agents
		?.output?.(threadId)
		.catch((error: unknown) => {
			lifecycle.warn(`reply of ${threadId}: ${String(error)}`);

			return null;
		});
	const body = output?.trim()
		? clip(output.trim())
		: `The agent finished its turn without a text answer; open thread ${threadId}.`;

	lifecycle.store.addComment({
		taskId: task.id,
		kind: CommentKind.Agent,
		authorName: threadId,
		body,
	});
	lifecycle.publish?.(CHANGED_CHANNEL, {});
	lifecycle.publish?.(STATUS_CHANNEL, {
		key: task.key,
		title: task.title,
		status: "reply",
	});
};
