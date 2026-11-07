import type { Task } from "../store/index.js";
import { requireTaskByKey } from "./detail.js";
import { engineTaskOf } from "./engine-tasks.js";
import { deletionRefusal } from "./remove-guard.js";
import { cancelWorking } from "./remove-working.js";
import type { BoardPorts } from "./types.js";

const removeChecked = async (
	ports: BoardPorts,
	task: Task,
	key: string,
	force: boolean,
) => {
	const engine = ports.engine();
	const core = await engineTaskOf(ports, task.id);
	const refusal = deletionRefusal(ports, task, core, key);

	if (refusal) {
		throw new Error(refusal);
	}

	await cancelWorking(ports, engine, task, core, key, force);
	ports.store.deleteTask(task.id);
	ports.changed();
};

// Deletes the task; one in flight is canceled first, and only with force. A merge cannot be canceled.
// With an engine the check, the cancel and the delete run under the project key (ADR 0019).
export const removeTask = async (
	ports: BoardPorts,
	key: string,
	force: boolean,
) => {
	const task = requireTaskByKey(ports, key);
	const engine = ports.engine();

	await (engine
		? engine.versions.serialize(task.projectId, () =>
				removeChecked(ports, task, key, force),
			)
		: removeChecked(ports, task, key, force));
};
