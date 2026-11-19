import { readBody } from "../triage/index.js";
import type { BoardPorts } from "./types.js";

// The pending proposal of each task, as a board row carries it.
export const pendingProposals = (ports: BoardPorts) => {
	const byTask = new Map<string, { id: string; summary: string }>();

	for (const row of ports.store.listPendingProposals()) {
		const body = readBody(row.body);

		if (body) {
			byTask.set(row.taskId, { id: row.id, summary: body.summary });
		}
	}

	return byTask;
};
