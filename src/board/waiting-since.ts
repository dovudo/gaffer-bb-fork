import type { BoardPorts } from "./types.js";

// Since when each task of the project waits where it is, for the "waited" text of a Needs you row: the pending
// triage proposal's time, else its open stage visit (ADR 0061).
export const waitingSinceOf = (
	ports: BoardPorts,
	projectId: string,
): Map<string, number> => {
	const now = ports.now?.() ?? Date.now();
	const since = new Map(
		ports.store
			.listStageVisits({ since: now, projectId })
			.filter((visit) => visit.leftAt === null)
			.map((visit) => [visit.taskId, visit.enteredAt]),
	);

	for (const proposal of ports.store.listPendingProposals()) {
		since.set(proposal.taskId, proposal.createdAt);
	}

	return since;
};
