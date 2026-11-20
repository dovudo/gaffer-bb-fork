import { CommentKind, LiveStatus, type Task } from "../store/index.js";
import { type BoardPorts, PERSON } from "./types.js";

// "BbHttpError: HTTP 409: Thread is archived" reads as "Thread is archived".
const reasonOf = (error: unknown) =>
	String(error instanceof Error ? error.message : error).replace(
		/^.*HTTP \d+: /,
		"",
	);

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
		// The person expects an answer: say where they asked that the agent never got the comment.
		ports.store.addComment({
			taskId: task.id,
			kind: CommentKind.System,
			authorName: "Gaffer",
			body: `Your comment did not reach the agent (${reasonOf(error)}). It is saved here; to hand it to a new agent turn use the stage's action (Request changes or Start again).`,
		});
		ports.changed();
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
		authorName: ports.actor ?? PERSON,
		body,
	});
	ports.changed();

	if (notify) {
		await steerAgent(ports, task, body);
	}
};
