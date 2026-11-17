import type { LaneId } from "./lane-table.js";

// One task of a goal as its card lists it; `note` is the short mark at the end of the row.
export interface GoalTask {
	key: string;
	title: string;
	note: string | null;
}

export interface GoalGroup {
	id: LaneId;
	title: string;
	tasks: GoalTask[];
}

export interface GoalTasks {
	groups: GoalGroup[];
	done: number;
	canceled: number;
}
