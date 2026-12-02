import { LOCAL_MACHINE } from "../machine-lock/index.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";

// A heavy step on the project's machine (a check, the install) holds the machine's lock while it runs, so a second
// task waits in its stage (ADR 0088). Called inside the step's work: a replayed step that already ran takes nothing.
export const heavy = <Value>(
	ports: Ports,
	run: Run,
	machine: string | null,
	step: string,
	work: () => Promise<Value>,
	signal?: AbortSignal,
): Promise<Value> => {
	const { taskId } = run.task.data;
	const key = ports.store.getTaskById(taskId)?.key ?? taskId;

	return ports.locks
		? ports.locks.run(
				machine ?? LOCAL_MACHINE,
				{ taskId, key, step },
				work,
				signal,
			)
		: work();
};
