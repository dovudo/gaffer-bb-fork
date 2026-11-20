import { WAITS_FOR_SLOT } from "../queue/index.js";
import { ALL_TRACKER_ID } from "./all-tracker.js";
import { engineTasks } from "./engine-tasks.js";
import { flowStatsOf } from "./flow-stats.js";
import { DAY_MS } from "./flow-time.js";
import type { FlowStatsInput } from "./input-types.js";
import { ownerWaiters } from "./owner-waiters.js";
import { queueViews } from "./queue.js";
import { DEFAULT_FLOW_DAYS, type FlowStats } from "./schema-flow.js";
import type { BoardPorts } from "./types.js";

// Where work piles up and how long it stays (ADR 0061), for one project or every active one.
export const flowStatsRead = async (
	ports: BoardPorts,
	input: FlowStatsInput,
): Promise<FlowStats> => {
	const days = input.days ?? DEFAULT_FLOW_DAYS;
	const now = ports.now?.() ?? Date.now();
	const all = input.trackerId === ALL_TRACKER_ID;
	const visits = ports.store.listStageVisits({
		since: now - days * DAY_MS,
		...(all ? { activeProjects: true } : { projectId: input.trackerId }),
	});
	const cores = await engineTasks(ports);
	const views = await queueViews(ports, cores);
	const slotWaiters = new Set(
		[...views]
			.filter(([, view]) => view?.reason.startsWith(WAITS_FOR_SLOT))
			.map(([taskId]) => taskId),
	);

	return flowStatsOf({
		visits,
		now,
		days,
		slotWaiters,
		ownerWaiters: ownerWaiters(ports, cores),
	});
};
