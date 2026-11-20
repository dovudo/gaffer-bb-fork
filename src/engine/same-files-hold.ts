import { sameFilesAs, sameFilesText } from "../queue/index.js";
import { CommentKind, type Task } from "../store/index.js";
import { itemsOf } from "./queue-items.js";
import type { Engine } from "./types.js";

// Without the queue a released task starts at once; it still waits while another task of its goal that changes
// the same areas runs (ADR 0078). Read fresh each time, so a start a moment ago counts. Says why once.
export const sameFilesHold = async (
	engine: Engine,
	task: Task,
	warned: Set<string>,
): Promise<boolean> => {
	if (!task.parentTaskId || !engine.store.taskTouches(task.id)) {
		return false;
	}

	const items = itemsOf(engine, await engine.core.listTasks());
	const key = sameFilesAs(items, task, engine.store.taskTouches);
	const mark = `files:${task.key}:${key}`;

	if (key && !warned.has(mark)) {
		warned.add(mark);
		engine.store.addComment({
			taskId: task.id,
			kind: CommentKind.System,
			authorName: "Gaffer",
			body: `Gaffer: ${sameFilesText(key)}`,
		});
	}

	return key !== null;
};
