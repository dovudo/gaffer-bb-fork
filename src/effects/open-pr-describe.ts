import type { BoardData } from "../flow/index.js";
import { type BodyInput, prBody } from "../pr/index.js";
import { CommentKind } from "../store/index.js";
import type { Ports } from "./ports.js";

// The newest comment of the AI reviewer, as the pull request's review summary.
const reviewOf = (ports: Ports, taskId: string, author: string) =>
	ports.store
		.listComments(taskId)
		.filter(
			(comment) =>
				comment.kind === CommentKind.System && comment.authorName === author,
		)
		.at(-1)?.body ?? null;

// The title and body of the task's pull request; null when the task is unknown to the store.
export const describePr = (
	ports: Ports,
	data: BoardData,
	author: string,
): { title: string; body: string } | null => {
	const task = ports.store.getTaskById(data.taskId);

	if (!task) {
		return null;
	}

	const input: BodyInput = {
		key: task.key,
		title: task.title,
		description: task.description,
		verify: data.review?.verify ?? [],
		aiReview: reviewOf(ports, data.taskId, author),
		commits: data.review?.commits ?? [],
	};

	return { title: `${task.key}: ${task.title}`, body: prBody(input) };
};
