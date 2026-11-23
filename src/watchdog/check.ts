import { nudge } from "./nudge.js";
import { park } from "./park.js";
import { markOf, type Seen, stuckOf } from "./stuck.js";
import type { WatchdogDeps, Watched } from "./types.js";

const openVisits = (deps: WatchdogDeps) =>
	new Map(
		deps.store
			.listStageVisits({ since: deps.now() })
			.filter((visit) => visit.leftAt === null)
			.map((visit) => [visit.taskId, visit.enteredAt] as const),
	);

// One look at the tasks of the last pass: a stuck one is nudged, or parked when this visit had its nudge.
// Each task fails on its own.
export const checkAll = async (
	deps: WatchdogDeps,
	list: Watched[],
	movedAt: (coreId: string) => number | null,
) => {
	const engine = deps.engine();

	if (!engine) {
		return;
	}

	const config = await deps.config();
	const visits = openVisits(deps);

	for (const item of list) {
		const seen: Seen = {
			...item,
			visitAt: visits.get(item.task.id) ?? null,
			movedAt: movedAt(item.core.id),
		};

		try {
			const stuck = await stuckOf(deps, engine, seen, config);

			if (stuck) {
				await (markOf(item) ? park(engine, stuck) : nudge(deps, engine, stuck));
			}
		} catch (error) {
			deps.warn(`watchdog ${item.task.key}: ${String(error)}`);
		}
	}
};
