import { EffectName } from "../flow/index.js";
import type { Task } from "../store/index.js";
import { runEffect } from "./effect-run.js";
import type { BoardPorts } from "./types.js";

const WAIT_MS = 20_000;
const POLL_MS = 500;

// The investigation thread the effect spawns in the background: the first task thread not there before.
export const investigate = async (ports: BoardPorts, task: Task) => {
	const known = (list: { threadId: string }[]) =>
		new Set(list.map((thread) => thread.threadId));
	const before = known(ports.store.listTaskThreads(task.id));

	await runEffect(ports, task, EffectName.Investigate);

	for (let waited = 0; waited <= WAIT_MS; waited += POLL_MS) {
		const fresh = ports.store
			.listTaskThreads(task.id)
			.find((thread) => !before.has(thread.threadId));

		if (fresh) {
			return { threadId: fresh.threadId };
		}

		await ports.sleep(POLL_MS);
	}

	throw new Error(
		"Gaffer: the investigation is starting; its thread will appear on the task shortly",
	);
};
