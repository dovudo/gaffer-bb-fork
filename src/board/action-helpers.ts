import { detailByKey, requireTaskByKey } from "./detail.js";
import { runEffect } from "./effect-run.js";
import type { TaskDetail, WriteResult } from "./schema-detail.js";
import type { BoardPorts } from "./types.js";

// Runs one effect and returns the task as a write result.
export const written = async (
	ports: BoardPorts,
	key: string,
	effect: string,
	label?: string,
): Promise<WriteResult> => {
	await runEffect(ports, requireTaskByKey(ports, key), effect, label);

	return { ok: true, detail: await detailByKey(ports, key) };
};

// Runs one effect and returns the task for the methods that report `paused`.
export const withDetail = async (
	ports: BoardPorts,
	key: string,
	effect: string,
): Promise<TaskDetail & { paused: boolean }> => {
	await runEffect(ports, requireTaskByKey(ports, key), effect);

	return { ...(await detailByKey(ports, key)), paused: false };
};
