import type { Task } from "gaffer";
import { type BoardData, type MachineWait, StageName } from "../flow/index.js";
import type { Engine } from "./types.js";

export const DEFAULT_MACHINE_WAIT_MS = 2 * 60 * 60_000;

type Waiting = Pick<Task<BoardData>, "stageName" | "enteredAt" | "data">;

// The wait a task is in now (ADR 0087): one of its current stage visit, or an older park the engine took over
// and sends back from needs_human. A wait left over from a visit the task has left is none.
export const activeWait = (core: Waiting): MachineWait | null => {
	const wait = core.data.machineWait;

	if (!wait) {
		return null;
	}

	if (wait.resumeTo) {
		return core.stageName === StageName.NeedsHuman ? wait : null;
	}

	return wait.visit === core.enteredAt ? wait : null;
};

export const machineName = async (engine: Engine, hostId: string) =>
	(await engine.machines?.name(hostId).catch(() => null)) ?? hostId;

// Under the project's key: the task as it is now, if it still waits on the same outage at the same counter.
export const stillWaiting = async (
	engine: Engine,
	core: Task<BoardData>,
	wait: MachineWait,
) => {
	const fresh = await engine.core.getTask(core.id);
	const now = fresh && activeWait(fresh);

	return fresh &&
		now &&
		!fresh.effectName &&
		fresh.counter === core.counter &&
		now.since === wait.since
		? fresh
		: null;
};
