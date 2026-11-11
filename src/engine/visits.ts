import type { Task as CoreTask } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { columnRoleOf, KANBAN_SPEC } from "../spec/index.js";
import { LaneId, laneOfRole } from "../ui/lane-table.js";
import type { Engine } from "./types.js";

// The core's stage is the truth: the task is in it now. The lane comes from the stage's role under the
// task's own pin (ADR 0060), so a renamed or custom stage lands where the board draws it. A stage
// that is the same as the open visit changes nothing (ADR 0061).
export const recordVisit = (
	engine: Engine,
	taskId: string,
	core: CoreTask<BoardData>,
) => {
	const pinned = engine.versions.pinned.ofTask(core);
	const role = columnRoleOf(
		pinned.ok ? pinned.spec : KANBAN_SPEC,
		core.stageName,
	);

	engine.store.recordStageVisit({
		taskId,
		stage: core.stageName,
		lane: laneOfRole(role) ?? LaneId.Working,
		at: engine.now?.() ?? Date.now(),
	});
};
