import type { Comment, Task } from "../store/index.js";
import { LiveStatus } from "../store/index.js";
import type { CliDeps } from "./types.js";

const LIVE = [LiveStatus.Starting, LiveStatus.Working, LiveStatus.Idle];

// Sends the comment to the task's newest live agent thread; false when there is none.
export const notifyThread = async (
	{ store, threads }: CliDeps,
	task: Task,
	comment: Comment,
): Promise<boolean> => {
	const target = store
		.listTaskThreads(task.id)
		.filter((item) => LIVE.includes(item.liveStatus))
		.at(-1);

	if (!target) {
		return false;
	}

	await threads.send(
		target.threadId,
		`New comment on ${task.key} from ${comment.authorName}:\n\n${comment.body}`,
	);

	return true;
};
