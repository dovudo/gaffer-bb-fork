import { LaneId } from "./lane-table.js";
import type { GoalGroup, GoalTask } from "./types-goal.js";

// How many tasks a folded group of a goal card shows before "N more".
export const GOAL_FOLD_LIMIT = 3;

// Lanes where nothing runs and nothing waits on a person: a long list there folds.
const FOLDED: ReadonlySet<LaneId> = new Set([LaneId.Start, LaneId.Backlog]);

// The tasks of a goal group the card shows: all of them, or the first GOAL_FOLD_LIMIT of a foldable group
// that is not opened. `foldable` says whether the group gets a "N more" / "Show less" line at all.
export const foldGoalGroup = (
	group: GoalGroup,
	opened: boolean,
): { shown: GoalTask[]; hidden: number; foldable: boolean } => {
	const foldable = FOLDED.has(group.id) && group.tasks.length > GOAL_FOLD_LIMIT;

	if (!foldable || opened) {
		return { shown: group.tasks, hidden: 0, foldable };
	}

	return {
		shown: group.tasks.slice(0, GOAL_FOLD_LIMIT),
		hidden: group.tasks.length - GOAL_FOLD_LIMIT,
		foldable,
	};
};
