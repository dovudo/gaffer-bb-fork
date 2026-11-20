import { EffectName } from "../flow/index.js";
import { CommentKind } from "../store/index.js";
import { runEffect } from "./effect-run.js";
import type { BoardPorts } from "./types.js";

// «Закрыть» on the backlog review card (ADR 0079): the task's own cancel, as the board's button runs it, then
// the review's reason on the task. A refused cancel throws, and nothing is written.
export const cancelBacklogTask = async (
	ports: BoardPorts,
	taskId: string,
	comment: string,
): Promise<void> => {
	const task = ports.store.getTaskById(taskId);

	if (!task) {
		throw new Error("the task is gone");
	}

	await runEffect(ports, task, EffectName.Cancel);
	ports.store.addComment({
		taskId,
		kind: CommentKind.System,
		authorName: "Gaffer",
		body: comment,
	});
};
