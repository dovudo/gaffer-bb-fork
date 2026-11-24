import type { BoardLayout, BoardRow } from "../board/ui.js";
import { goalNote, holdsOf } from "./goal-task-note.js";
import { LANES, LaneId } from "./lane-table.js";
import { laneOfStage } from "./lanes.js";
import { needsYou } from "./needs-you.js";
import type { GoalTasks } from "./types-goal.js";

// The lanes a goal card lists its tasks under, most urgent first. Done and Canceled fold into counts.
const ORDER: readonly LaneId[] = [
	LaneId.NeedsYou,
	LaneId.Review,
	LaneId.Working,
	LaneId.Checking,
	LaneId.Pr,
	LaneId.Waiting,
	LaneId.Planning,
	LaneId.Start,
	LaneId.Backlog,
	LaneId.Goals,
];

// A task that waits on a person is listed under "Needs you" in whatever stage it stopped (needsYou).
const laneOf = (layout: BoardLayout, row: BoardRow) =>
	needsYou(row) ? LaneId.NeedsYou : laneOfStage(layout, row.stage);

// The tasks of a goal as the goal card lists them: grouped by the board's own lanes in ORDER, empty lanes
// left out, by number inside a lane. In "Needs you" the task that holds the most work comes first.
// A task whose stage has no lane is left out, as on the board. `rows` are all rows, not the filtered ones.
export const goalTasks = (
	layout: BoardLayout,
	goalKey: string,
	rows: readonly BoardRow[],
): GoalTasks => {
	const laned = rows
		.filter((row) => row.epic === goalKey)
		.map((row) => ({ row, lane: laneOf(layout, row) }))
		.sort((left, right) => left.row.number - right.row.number);
	const inLane = (lane: LaneId) => laned.filter((task) => task.lane === lane);
	const holds = holdsOf(
		ORDER.flatMap((lane) => inLane(lane).map((task) => task.row)),
	);
	const held = (key: string) => holds.get(key) ?? 0;

	const groups = ORDER.map((lane) => ({
		id: lane,
		title: LANES.find((entry) => entry.id === lane)?.title ?? lane,
		tasks: inLane(lane)
			.sort((left, right) =>
				lane === LaneId.NeedsYou ? held(right.row.key) - held(left.row.key) : 0,
			)
			.map(({ row }) => ({
				key: row.key,
				title: row.title,
				note: goalNote(lane, row, holds),
			})),
	})).filter((group) => group.tasks.length > 0);

	return {
		groups,
		done: inLane(LaneId.Done).length,
		canceled: inLane(LaneId.Canceled).length,
	};
};
