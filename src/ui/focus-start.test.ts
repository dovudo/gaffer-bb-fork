import { describe, expect, it } from "vitest";
import { activityEvent } from "./activity-fixture.js";
import { defaultView } from "./focus-default.js";
import { focusQueue, queueCount } from "./focus-queue.js";
import { latestLines, runningLine } from "./focus-running.js";
import {
	isIdList,
	liveSnoozes,
	shownStarts,
	startLine,
} from "./focus-start.js";
import { LaneId } from "./lane-table.js";

const start = (id: string) => ({ proposal: { id } });

describe("start questions", () => {
	it("reads the proposal's first sentence as the recommendation", () => {
		expect(startLine("Да, стоит доделать. Осталось два шага.")).toBe(
			"Да, стоит доделать.",
		);
		expect(startLine("")).toBe("");
	});

	it("hides a put-off proposal and forgets ids no longer pending", () => {
		const rows = [start("p1"), start("p2")];

		expect(shownStarts(rows, ["p2"])).toEqual([start("p1")]);
		expect(liveSnoozes(["p2", "gone"], rows)).toEqual(["p2"]);
		expect(isIdList(["a"])).toBe(true);
		expect(isIdList([1])).toBe(false);
		expect(isIdList("a")).toBe(false);
	});
});

describe("defaultView", () => {
	it("opens Focus while a decision or a start question not put off waits, else Board", () => {
		const rows = [
			{ key: "A-1", priority: "none", attention: false, ...start("p1") },
			{ key: "A-2", priority: "none", attention: false, lane: LaneId.Working },
		];
		const laneOf = (row: { lane?: LaneId }) => row.lane;

		expect(queueCount(focusQueue(rows, laneOf))).toBe(1);
		expect(queueCount(focusQueue(rows, laneOf, ["p1"]))).toBe(0);
		expect(defaultView(1)).toBe("focus");
		expect(defaultView(0)).toBe("board");
	});
});

describe("runningLine", () => {
	it("says the task's newest feed line, else its stage", () => {
		const lines = latestLines([
			activityEvent("A-1", 30, "agent", "Пишу тесты для парсера"),
			activityEvent("A-1", 20, "agent", "Читаю код"),
		]);

		expect(runningLine(lines, "A-1", "Working")).toBe("Пишу тесты для парсера");
		expect(runningLine(lines, "A-2", "Working")).toBe(
			"Агент работает: Working",
		);
	});
});
