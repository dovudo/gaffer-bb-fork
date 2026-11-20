import { GoalPhase } from "../goals/types.js";
import { LaneId } from "./lane-table.js";

// The lane a goal's own state puts it in, over its stage's lane (ADR 0075): all its tasks are done and its pull
// request waits for the merge → PR / merge; the pull request was closed unmerged or the branch could not be
// published → Needs you. Null for every other row: the stage decides.
export const goalLaneOf = (row: {
	goalBranch?: { phase: GoalPhase } | undefined;
}): LaneId | null => {
	switch (row.goalBranch?.phase) {
		case GoalPhase.Review:
			return LaneId.Pr;
		case GoalPhase.Closed:
		case GoalPhase.Blocked:
			return LaneId.NeedsYou;
		default:
			return null;
	}
};
