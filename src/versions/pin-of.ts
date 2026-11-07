import type { Task } from "gaffer";
import type { BoardData } from "../flow/index.js";
import type { PinRead } from "./types.js";

// The authoritative pin, from the core task's data; a missing field or null is null. A value that is
// not a positive integer reads `task <data.taskId> has a malformed flow version pin: <JSON value>`,
// with the store task id, as the core data holds it.
export const pinOf = (task: Pick<Task<BoardData>, "id" | "data">): PinRead => {
	const value: unknown = task.data.flowVersionId;

	if (value === undefined || value === null) {
		return { ok: true, pin: null };
	}

	return typeof value === "number" && Number.isInteger(value) && value > 0
		? { ok: true, pin: value }
		: {
				ok: false,
				reason: `task ${task.data.taskId} has a malformed flow version pin: ${JSON.stringify(value)}`,
			};
};
