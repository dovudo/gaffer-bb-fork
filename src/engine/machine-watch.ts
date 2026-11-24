import type { Task } from "gaffer";
import { type BoardData, FLOW_NAME, type MachineWait } from "../flow/index.js";
import type { Task as StoredTask } from "../store/index.js";
import { activeWait, DEFAULT_MACHINE_WAIT_MS } from "./machine-check.js";
import { adoptLegacy } from "./machine-legacy.js";
import { parkGone } from "./machine-park.js";
import { resume, tell } from "./machine-wait.js";
import { slotFree } from "./slot.js";
import type { Engine } from "./types.js";

const one = async (
	engine: Engine,
	task: StoredTask,
	core: Task<BoardData>,
	wait: MachineWait,
	now: number,
	limitMs: number,
) => {
	if (!wait.told) {
		await tell(engine, task, core, wait, limitMs);
	}

	const online =
		(await engine.machines?.online(wait.hostId).catch(() => null)) ?? null;
	const over = now - wait.since >= limitMs;

	// Given up only when the machine is still away, or a try after the limit lost the link again.
	if (over && (online === false || wait.lastAt >= wait.since + limitMs)) {
		await parkGone(engine, task, core, wait, now);

		return;
	}

	// While bb says the machine is away nothing is called on it; unknown counts as back. An older park goes back to
	// work only into a free slot of its project (ADR 0088); a wait in its stage holds its slot already.
	if (
		online !== false &&
		now >= wait.nextAt &&
		(!wait.resumeTo || (await slotFree(engine, task.projectId)))
	) {
		await resume(engine, task, core, wait);
	}
};

// One pass of the machine watcher (ADR 0087), run by the projection: the tasks that wait for their machine in
// their stage, and the older parks it takes over from needs_human. Level-triggered on the task's data.
export const watchMachineWaits = async (
	engine: Engine,
	cores: Task<BoardData>[],
	now: number,
) => {
	const limitMs =
		(await engine.machines?.waitLimitMs().catch(() => null)) ??
		DEFAULT_MACHINE_WAIT_MS;

	for (const listed of cores) {
		const link = engine.store.findByCoreTask(listed.id);
		const task = link && engine.store.getTaskById(link.taskId);

		if (listed.flowName !== FLOW_NAME || listed.effectName || !task) {
			continue;
		}

		try {
			const core = await adoptLegacy(engine, task, listed, now);
			const wait = activeWait(core);

			if (wait) {
				await one(engine, task, core, wait, now, limitMs);
			}
		} catch (error) {
			engine.onError(error);
		}
	}
};
