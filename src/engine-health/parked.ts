import type { Task } from "gaffer";
import { connectionLost } from "../effects/index.js";
import { activeWait, type Engine, outageNext } from "../engine/index.js";
import { type BoardData, StageName } from "../flow/index.js";
import { outageRetry } from "../ui/needs-you-ask.js";

export type Parked = { machine: string; since: number };

// Tasks parked on a lost connection to their project's machine that Gaffer still retries by itself: a stop whose
// reason is an outage and names a lost connection, while the retries of this plugin start are not used up.
type ParkedCore = Pick<
	Task<BoardData>,
	"id" | "stageName" | "effectName" | "counter" | "enteredAt" | "data"
>;

// What the count reads of the engine: its core tasks, the store's links and the outage retries.
export type ParkedEngine = Pick<Engine, "outages"> & {
	core: { listTasks: () => Promise<ParkedCore[]> };
	store: Pick<Engine["store"], "findByCoreTask" | "getTaskById">;
};

export const parkedOnLink = async (
	engine: ParkedEngine,
	machineOf: (projectId: string) => string | null,
): Promise<Parked[]> => {
	const cores = await engine.core.listTasks();

	return cores.flatMap((core): Parked[] => {
		const reason = core.data.reason ?? "";
		const link = engine.store.findByCoreTask(core.id);
		const task = link && engine.store.getTaskById(link.taskId);
		const machine = task ? machineOf(task.projectId) : null;
		const wait = core.effectName ? null : activeWait(core);

		// A task that waits for its machine by itself (ADR 0087).
		if (task && wait) {
			return [{ machine: wait.hostId, since: wait.since }];
		}

		if (
			!task ||
			!machine ||
			core.stageName !== StageName.NeedsHuman ||
			core.effectName ||
			!connectionLost(reason) ||
			!outageRetry(reason)
		) {
			return [];
		}

		const next = engine.outages
			? outageNext(engine.outages, task.id, core.counter)
			: null;

		if (next && next.at === null) {
			return [];
		}

		const seen = engine.outages?.seen.get(task.id);

		return [{ machine, since: seen?.at ?? Date.parse(task.updatedAt) }];
	});
};
