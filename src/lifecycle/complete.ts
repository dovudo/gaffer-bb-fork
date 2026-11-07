import { callUnlocked, coreTaskOf } from "../engine/index.js";
import { completionOf } from "../versions/index.js";
import type { Lifecycle } from "./types.js";

// An idle build thread means the agent finished. Submits completionOf(pinned spec, stage) when the task
// is idle and its data.threadId is this thread, under the project key via callUnlocked with its counter.
// No completion for the stage submits nothing; an unreadable pin warns with its reason (ADR 0020).
export const submitOnIdle = async (
	lifecycle: Lifecycle,
	threadId: string,
): Promise<void> => {
	const engine = lifecycle.engine();
	const link = lifecycle.store.getThread(threadId);
	const task = link && engine?.store.getTaskById(link.taskId);

	if (!engine || !link || !task) {
		return;
	}

	await engine.versions.serialize(task.projectId, async () => {
		const core = await coreTaskOf(engine, link.taskId);

		if (!core || core.effectName || core.data.threadId !== threadId) {
			return;
		}

		const pinned = engine.versions.pinned.ofTask(core);

		if (!pinned.ok) {
			lifecycle.warn(`submit on idle ${threadId}: ${pinned.reason}`);

			return;
		}

		const completion = completionOf(pinned.spec, core.stageName);

		if (completion) {
			await callUnlocked(engine, link.taskId, completion, core.counter);
		}
	});
};
