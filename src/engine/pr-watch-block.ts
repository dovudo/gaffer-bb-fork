import type { Task } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { CommentKind } from "../store/index.js";
import { InternalEffect } from "../versions/index.js";
import { CHANGED_CHANNEL } from "./call.js";
import type { Engine } from "./types.js";

// The self-check gave up: the task goes to needs_human with the reason, once. The state is re-read under the
// project key and the call is fenced on the counter, so a click that came meanwhile (or a task that already
// left the stage) is left alone. Returns whether the task was parked.
export const parkUnchecked = async (
	engine: Engine,
	taskId: string,
	seen: Task<BoardData>,
	reason: string,
): Promise<boolean> => {
	const task = engine.store.getTaskById(taskId);

	if (!task) {
		return false;
	}

	return engine.versions.serialize(task.projectId, async () => {
		const core = await engine.core.getTask(seen.id);

		if (
			!core ||
			core.stageName !== seen.stageName ||
			core.effectName ||
			core.counter !== seen.counter
		) {
			return false;
		}

		await engine.core.update(seen.id, (latest) => ({ ...latest, reason }));
		const answer = await engine.core.call(seen.id, InternalEffect.Block, {
			expectedCounter: core.counter,
			requestId: `prwatch:${taskId}:${core.counter}`,
		});

		if (!answer.ok) {
			return false;
		}

		engine.store.addComment({
			taskId,
			kind: CommentKind.System,
			authorName: "Gaffer",
			body: `Gaffer: ${reason}`,
		});
		engine.publish(CHANGED_CHANNEL, {});

		return true;
	});
};
