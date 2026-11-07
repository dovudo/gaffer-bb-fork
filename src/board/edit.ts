import { detailOf, requireTaskByKey } from "./detail.js";
import type { UpdateInput } from "./input-types.js";
import { setLabels } from "./labels.js";
import type { WriteResult } from "./schema-detail.js";
import type { BoardPorts } from "./types.js";

// Fields of the task; the version the board sends is not checked.
export const editTask = async (
	ports: BoardPorts,
	key: string,
	change: UpdateInput["change"],
): Promise<WriteResult> => {
	const task = requireTaskByKey(ports, key);

	ports.store.updateTask(task.id, {
		title: change.title,
		description: change.description,
		priority: change.priority,
	});

	if (change.labels) {
		setLabels(ports.store, task.id, change.labels);
	}

	ports.changed();

	return {
		ok: true,
		detail: await detailOf(ports, requireTaskByKey(ports, key)),
	};
};
