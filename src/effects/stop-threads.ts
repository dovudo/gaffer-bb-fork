import { LiveStatus, REFERENCE_PRESET } from "../store/index.js";
import type { Ports, TaskThreads } from "./ports.js";

// A thread still running; an idle thread is not LIVE. The deletion guard and migration draining use this set.
export const LIVE = [LiveStatus.Starting, LiveStatus.Working];

// Stops the task's attached threads that are still running; a gone thread is fine.
export const stopTaskThreads = (
	ports: Pick<Ports, "agents" | "store">,
): TaskThreads => ({
	stopTaskThreads: async (taskId) => {
		const live = ports.store
			.listTaskThreads(taskId)
			// A reference thread is the user's own session; stopping the task never stops it.
			.filter(
				(thread) =>
					LIVE.includes(thread.liveStatus) &&
					thread.presetName !== REFERENCE_PRESET,
			);

		await Promise.allSettled(
			live.map((thread) => ports.agents.stop(thread.threadId)),
		);
	},
});
