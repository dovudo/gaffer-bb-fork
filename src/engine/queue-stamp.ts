import type { Item } from "../queue/index.js";
import type { Engine } from "./types.js";

// Writes when a task entered the queue stage, tied to the core counter, so a task that left and came back is
// stamped again. Under the project key and only while the task is still where it was seen; data only, the
// counter does not move.
export const stampQueued = async (engine: Engine, item: Item, now: number) => {
	const { core, task } = item;

	if (core.data.queuedAt?.counter === core.counter) {
		return;
	}

	await engine.versions.serialize(task.projectId, async () => {
		const latest = await engine.core.getTask(core.id);

		if (
			latest?.stageName === core.stageName &&
			latest.counter === core.counter
		) {
			await engine.core.update(core.id, (data) => ({
				...data,
				queuedAt: { counter: core.counter, at: now },
			}));
		}
	});
};
