import { describe, expect, it } from "vitest";
import { boardRow } from "../../test/fixtures/board-row.js";
import { layoutOf } from "../board/layout.js";
import type { BoardRow } from "../board/ui.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { foldGoalGroup, GOAL_FOLD_LIMIT } from "./goal-fold.js";
import { goalTasks } from "./goal-tasks.js";
import { LaneId } from "./lane-table.js";

const layout = layoutOf(KANBAN_SPEC);

// A task of goal A-1 in `stage`; `more` sets what the case is about (who it waits on, a thrown effect).
const task = (
	number: number,
	stage: string,
	more: Partial<BoardRow> = {},
): BoardRow => ({
	...boardRow(`A-${number}`, stage, number),
	epic: "A-1",
	attention: stage === "needs_human",
	...more,
});

const keysOf = (rows: readonly BoardRow[]) =>
	goalTasks(layout, "A-1", rows).groups.map((group) => [
		group.id,
		group.tasks.map((entry) => entry.key),
	]);

describe("goalTasks", () => {
	it("groups a goal's tasks by the board's lanes, most urgent first, and leaves empty lanes out", () => {
		const rows = [
			task(2, "backlog"),
			task(3, "building"),
			task(4, "needs_human"),
			task(5, "verifying"),
			task(6, "todo"),
		];

		expect(keysOf(rows)).toEqual([
			[LaneId.NeedsYou, ["A-4"]],
			[LaneId.Working, ["A-3"]],
			[LaneId.Checking, ["A-5"]],
			[LaneId.Start, ["A-6"]],
			[LaneId.Backlog, ["A-2"]],
		]);
	});

	it("names each group as the board names the lane", () => {
		const groups = goalTasks(layout, "A-1", [
			task(2, "needs_human"),
			task(3, "backlog"),
		]).groups;

		expect(groups.map((group) => group.title)).toEqual([
			"Needs you",
			"Backlog",
		]);
	});

	it("lists only the tasks of that goal: not the goal itself, not another goal's tasks", () => {
		const rows = [
			boardRow("A-1", "backlog", 1),
			task(2, "backlog"),
			task(9, "backlog", { epic: "A-8" }),
			boardRow("A-10", "backlog", 10),
		];

		expect(keysOf(rows)).toEqual([[LaneId.Backlog, ["A-2"]]]);
	});

	it("folds done and canceled tasks into counts instead of listing them", () => {
		const result = goalTasks(layout, "A-1", [
			task(2, "done"),
			task(3, "done"),
			task(4, "canceled"),
			task(5, "backlog"),
		]);

		expect(result.done).toBe(2);
		expect(result.canceled).toBe(1);
		expect(result.groups.map((group) => group.id)).toEqual([LaneId.Backlog]);
	});

	it("orders the tasks of a lane by number", () => {
		const rows = [task(7, "backlog"), task(3, "backlog"), task(5, "backlog")];

		expect(keysOf(rows)).toEqual([[LaneId.Backlog, ["A-3", "A-5", "A-7"]]]);
	});

	it("lists a task whose effect threw under Needs you, whatever its stage", () => {
		const rows = [
			task(2, "building", {
				effectError: { effect: "build", message: "boom" },
			}),
		];

		expect(keysOf(rows)).toEqual([[LaneId.NeedsYou, ["A-2"]]]);
	});
});

describe("goalTasks notes", () => {
	const noteOf = (rows: readonly BoardRow[], key: string) =>
		goalTasks(layout, "A-1", rows)
			.groups.flatMap((group) => group.tasks)
			.find((entry) => entry.key === key)?.note;

	it("marks a task that waits on a person with how many open tasks it holds back", () => {
		const rows = [
			task(2, "needs_human"),
			task(3, "backlog", { blockedOn: ["A-2"] }),
			task(4, "backlog", { blockedOn: ["A-2"] }),
		];

		expect(noteOf(rows, "A-2")).toBe("holds 2");
	});

	it("puts the Needs-you task that holds the most work first, then by number", () => {
		const rows = [
			task(2, "needs_human"),
			task(3, "needs_human"),
			task(4, "needs_human"),
			task(5, "backlog", { blockedOn: ["A-3"] }),
			task(6, "backlog", { blockedOn: ["A-3", "A-4"] }),
		];

		expect(keysOf(rows)[0]).toEqual([LaneId.NeedsYou, ["A-3", "A-4", "A-2"]]);
		expect(noteOf(rows, "A-2")).toBeNull();
	});

	it("does not count a done or canceled task as held back", () => {
		const rows = [
			task(2, "needs_human"),
			task(3, "canceled", { blockedOn: ["A-2"] }),
			task(4, "done", { blockedOn: ["A-2"] }),
			task(5, "backlog", { blockedOn: ["A-2"] }),
		];

		expect(noteOf(rows, "A-2")).toBe("holds 1");
	});

	it("says what a task that has not started waits for", () => {
		const rows = [
			task(2, "backlog", { blockedOn: ["A-9"] }),
			task(3, "backlog", { blockedOn: ["A-9", "A-8", "A-7"] }),
			task(4, "backlog"),
		];

		expect(noteOf(rows, "A-2")).toBe("waits A-9");
		expect(noteOf(rows, "A-3")).toBe("waits A-9 +2");
		expect(noteOf(rows, "A-4")).toBeNull();
	});
});

describe("foldGoalGroup", () => {
	const groupOf = (stage: string, count: number) => {
		const rows = Array.from({ length: count }, (_unused, index) =>
			task(index + 2, stage),
		);
		const [group] = goalTasks(layout, "A-1", rows).groups;

		if (!group) {
			throw new Error("no group");
		}

		return group;
	};

	it("shows the first tasks of a long Backlog and counts the rest", () => {
		const folded = foldGoalGroup(groupOf("backlog", 5), false);

		expect(folded.shown.map((entry) => entry.key)).toEqual([
			"A-2",
			"A-3",
			"A-4",
		]);
		expect(folded.hidden).toBe(5 - GOAL_FOLD_LIMIT);
		expect(folded.foldable).toBe(true);
	});

	it("shows every task once the group is opened, and can fold again", () => {
		const opened = foldGoalGroup(groupOf("backlog", 5), true);

		expect(opened.shown).toHaveLength(5);
		expect(opened.hidden).toBe(0);
		expect(opened.foldable).toBe(true);
	});

	it("never folds a short group", () => {
		const short = foldGoalGroup(groupOf("backlog", GOAL_FOLD_LIMIT), false);

		expect(short.hidden).toBe(0);
		expect(short.foldable).toBe(false);
	});

	it("never folds tasks that wait on a person, however many", () => {
		const waiting = foldGoalGroup(groupOf("needs_human", 6), false);

		expect(waiting.shown).toHaveLength(6);
		expect(waiting.foldable).toBe(false);
	});
});
