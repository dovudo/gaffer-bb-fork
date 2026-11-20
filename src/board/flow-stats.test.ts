import { describe, expect, it } from "vitest";
import type { StageVisit } from "../store/index.js";
import { LaneId } from "../ui/lane-table.js";
import { flowStatsOf } from "./flow-stats.js";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const NOW = 100 * DAY;
const NONE: ReadonlySet<string> = new Set();

let counter = 0;
const visit = (
	lane: LaneId,
	enteredAgo: number,
	leftAgo: number | null,
	extra: Partial<StageVisit> = {},
): StageVisit => {
	counter += 1;

	return {
		taskId: `t${counter}`,
		projectId: "p1",
		prefix: "ABC",
		stage: lane,
		lane,
		enteredAt: NOW - enteredAgo,
		leftAt: leftAgo === null ? null : NOW - leftAgo,
		...extra,
	};
};

const stats = (
	visits: StageVisit[],
	slotWaiters: ReadonlySet<string> = NONE,
	days = 14,
) => flowStatsOf({ visits, now: NOW, days, slotWaiters });

const laneOf = (visits: StageVisit[], lane: LaneId) =>
	stats(visits).lanes.find((entry) => entry.lane === lane);

describe("lane numbers", () => {
	it("counts cards now and averages finished visits", () => {
		const lane = laneOf(
			[
				visit(LaneId.NeedsYou, 5 * HOUR, 3 * HOUR),
				visit(LaneId.NeedsYou, 10 * HOUR, 4 * HOUR),
				visit(LaneId.NeedsYou, HOUR, null),
			],
			LaneId.NeedsYou,
		);

		expect(lane).toEqual({
			lane: LaneId.NeedsYou,
			wip: 1,
			avgMs: 4 * HOUR,
			p85Ms: 6 * HOUR,
			visits: 2,
		});
	});

	it("takes the 85th percentile by nearest rank", () => {
		const visits = Array.from({ length: 10 }, (_, index) =>
			visit(LaneId.Working, (index + 2) * HOUR, HOUR),
		);

		// spans 1..10 h: rank ceil(0.85 * 10) = 9 -> 9 h
		expect(laneOf(visits, LaneId.Working)?.p85Ms).toBe(9 * HOUR);
	});

	it("ignores visits that ended before the window", () => {
		const lane = laneOf(
			[
				visit(LaneId.Working, 30 * DAY, 29 * DAY),
				visit(LaneId.Working, 3 * HOUR, 2 * HOUR),
			],
			LaneId.Working,
		);

		expect(lane).toMatchObject({ visits: 1, avgMs: HOUR });
	});

	it("leaves a lane out when it has no card and no visit, and has no average without a finished visit", () => {
		const result = stats([visit(LaneId.Start, HOUR, null)]);

		expect(result.lanes).toEqual([
			{ lane: LaneId.Start, wip: 1, avgMs: null, p85Ms: null, visits: 0 },
		]);
	});
});

describe("throughput", () => {
	it("counts tasks that entered done in the window per day, per project too", () => {
		const result = stats(
			[
				visit(LaneId.Done, 2 * DAY, null),
				visit(LaneId.Done, 5 * DAY, null),
				visit(LaneId.Done, 20 * DAY, null),
				visit(LaneId.Done, DAY, null, { projectId: "p2", prefix: "OTH" }),
			],
			NONE,
			10,
		);

		expect(result.throughput).toBe(0.3);
		expect(result.projects.map((p) => [p.prefix, p.throughput])).toEqual([
			["ABC", 0.2],
			["OTH", 0.1],
		]);
	});
});

describe("the bottleneck", () => {
	it("is the lane with the largest cards x wait", () => {
		const result = stats([
			visit(LaneId.NeedsYou, 9 * HOUR, null),
			visit(LaneId.NeedsYou, 9 * HOUR, null),
			visit(LaneId.NeedsYou, 9 * HOUR, null),
			visit(LaneId.Working, HOUR, null),
			visit(LaneId.Working, HOUR, null),
		]);

		expect(result.bottleneck).toEqual({
			lane: LaneId.NeedsYou,
			reason: "Needs you: 3 cards waiting on average 9 h",
			cards: 3,
			waitMs: 9 * HOUR,
		});
	});

	it("counts a task that waits on the owner outside an attention stage under Needs you, as the board shows it", () => {
		const proposed = visit(LaneId.Backlog, 9 * HOUR, null);
		const result = flowStatsOf({
			visits: [
				visit(LaneId.NeedsYou, 9 * HOUR, null),
				visit(LaneId.NeedsYou, 9 * HOUR, null),
				proposed,
			],
			now: NOW,
			days: 14,
			slotWaiters: NONE,
			ownerWaiters: new Set([proposed.taskId]),
		});

		expect(result.bottleneck).toMatchObject({
			lane: LaneId.NeedsYou,
			cards: 3,
		});
	});

	it("uses the usual wait of a lane when its cards just arrived", () => {
		const result = stats([
			visit(LaneId.NeedsYou, 10 * HOUR, 2 * HOUR),
			visit(LaneId.NeedsYou, MIN, null),
			visit(LaneId.NeedsYou, MIN, null),
		]);

		expect(result.bottleneck).toMatchObject({
			lane: LaneId.NeedsYou,
			waitMs: 8 * HOUR,
		});
	});

	it("names the WIP limit when To start tasks wait for a slot", () => {
		const waiting = [
			visit(LaneId.Start, 3 * HOUR, null),
			visit(LaneId.Start, 3 * HOUR, null),
			visit(LaneId.Start, 3 * HOUR, null),
			visit(LaneId.Start, 3 * HOUR, null),
		];
		const result = stats(
			waiting,
			new Set(waiting.map((entry) => entry.taskId)),
		);

		expect(result.bottleneck).toMatchObject({
			lane: LaneId.Start,
			cards: 4,
			reason: "To start: 4 tasks wait for a free slot, on average 3 h",
		});
	});

	it("does not count To start tasks that wait for something else", () => {
		expect(
			stats([
				visit(LaneId.Start, 3 * HOUR, null),
				visit(LaneId.Start, 3 * HOUR, null),
			]).bottleneck,
		).toBeNull();
	});

	it("is null below the thresholds: one card, a short wait, backlog and done", () => {
		expect(
			stats([visit(LaneId.NeedsYou, 9 * HOUR, null)]).bottleneck,
		).toBeNull();
		expect(
			stats([
				visit(LaneId.NeedsYou, 5 * MIN, null),
				visit(LaneId.NeedsYou, 5 * MIN, null),
			]).bottleneck,
		).toBeNull();
		expect(
			stats([
				visit(LaneId.Backlog, 9 * DAY, null),
				visit(LaneId.Backlog, 9 * DAY, null),
				visit(LaneId.Done, 9 * DAY, null),
				visit(LaneId.Done, 9 * DAY, null),
			]).bottleneck,
		).toBeNull();
	});

	it("prefers Needs you on a tie", () => {
		const result = stats([
			visit(LaneId.Working, 2 * HOUR, null),
			visit(LaneId.Working, 2 * HOUR, null),
			visit(LaneId.NeedsYou, 2 * HOUR, null),
			visit(LaneId.NeedsYou, 2 * HOUR, null),
		]);

		expect(result.bottleneck?.lane).toBe(LaneId.NeedsYou);
	});
});
