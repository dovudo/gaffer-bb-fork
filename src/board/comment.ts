import { CommentKind, LiveStatus, type Task } from "../store/index.js";
import { type BoardPorts, PERSON } from "./types.js";

const LIVE = [LiveStatus.Starting, LiveStatus.Working, LiveStatus.Idle];

// Steers the task's newest live agent thread with the comment; a failed send is only a warning.
const steerAgent = async (ports: BoardPorts, task: Task, body: string) => {
	const thread = ports.store
		.listTaskThreads(task.id)
		.filter((item) => LIVE.includes(item.liveStatus))
		.at(-1);

	if (!thread) {
		return;
	}

	try {
		await ports.threads.send(
			thread.threadId,
			`${PERSON} commented on ${task.key}: ${body}`,
		);
		// The thread's answer is copied to the task's comments when its turn ends (lifecycle/reply.ts).
		ports.store.markReply(thread.threadId, task.id);
	} catch (error) {
		ports.warn(`comment ${task.key}: ${String(error)}`);
	}
};

export const addUserComment = async (
	ports: BoardPorts,
	task: Task,
	body: string,
	notify: boolean,
) => {
	ports.store.addComment({
		taskId: task.id,
		kind: CommentKind.User,
		authorName: PERSON,
		body,
	});
	ports.changed();

	if (notify) {
		await steerAgent(ports, task, body);
	}
};
