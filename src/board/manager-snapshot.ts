import type { BoardSnapshot } from "../manager/index.js";
import { Stage } from "../store/index.js";
import { cardQuestionFull } from "../ui/card-question.js";
import { LaneId } from "../ui/lane-table.js";
import { groupByLane } from "../ui/lanes.js";
import { pageLayout } from "../ui/layout-page.js";
import { boardOf, layoutOfTracker } from "./all-reads.js";
import { ALL_TRACKER_ID } from "./all-tracker.js";
import { taskAsk } from "./owner-ask.js";
import type { BoardRow } from "./schema-row.js";
import type { BoardPorts } from "./types.js";

// The lanes where Gaffer's agents work now.
const RUNNING: ReadonlySet<LaneId> = new Set([
	LaneId.Planning,
	LaneId.Working,
	LaneId.Checking,
	LaneId.Pr,
]);

const CLOSED: ReadonlySet<string> = new Set([Stage.Done, Stage.Canceled]);

// What waits for the owner: the card's question and the ready brief's recommendation, when there is one.
const waitingOf = async (ports: BoardPorts, row: BoardRow) => {
	const ask = await taskAsk(ports, row.id).catch(() => null);

	return {
		key: row.key,
		title: row.title,
		question: ask?.question ?? cardQuestionFull(row).replace(/^❓ /, ""),
		recommended: ask?.recommended ?? null,
	};
};

// The board of every active project as the «all projects» board groups it, in short (src/manager/snapshot.ts).
export const managerSnapshot = async (
	ports: BoardPorts,
): Promise<BoardSnapshot> => {
	const rows = await boardOf(ports, ALL_TRACKER_ID);
	const layout = pageLayout(layoutOfTracker(ports, ALL_TRACKER_ID), null, rows);
	const lanes = layout ? groupByLane(layout, rows) : [];
	const pick = (id: LaneId) => lanes.find((lane) => lane.id === id)?.rows ?? [];
	const projects = ports.store.listActiveProjects().map((project) => ({
		prefix: project.prefix,
		name: project.name,
		lanes: lanes
			.map((lane) => ({
				title: lane.title,
				count: lane.rows.filter((row) => row.tracker === project.id).length,
			}))
			.filter((lane) => lane.count > 0),
	}));

	return {
		projects,
		waiting: await Promise.all(
			[...pick(LaneId.NeedsYou), ...pick(LaneId.Review)].map((row) =>
				waitingOf(ports, row),
			),
		),
		running: lanes
			.filter((lane) => RUNNING.has(lane.id))
			.flatMap((lane) =>
				lane.rows.map((row) => ({
					key: row.key,
					title: row.title,
					lane: lane.title,
				})),
			),
		goals: rows.flatMap((row) =>
			row.progress && !CLOSED.has(row.stage)
				? [{ key: row.key, title: row.title, ...row.progress }]
				: [],
		),
	};
};
