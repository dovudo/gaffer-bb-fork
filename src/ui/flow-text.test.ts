import { describe, expect, it } from "vitest";
import {
	bannerOf,
	durationText,
	laneAvgText,
	laneAvgTip,
	throughputText,
} from "./flow-text.js";
import { LaneId } from "./lane-table.js";

const MIN = 60_000;
const HOUR = 60 * MIN;

describe("flow text", () => {
	it("writes spans in minutes, hours and days", () => {
		expect(durationText(10_000)).toBe("1 min");
		expect(durationText(20 * MIN)).toBe("20 min");
		expect(durationText(2 * HOUR)).toBe("2 h");
		expect(durationText(150 * MIN)).toBe("2.5 h");
		expect(durationText(72 * HOUR)).toBe("3 d");
	});

	it("shows the lane average and a tooltip, or nothing without a finished visit", () => {
		expect(laneAvgText({ avgMs: 2 * HOUR })).toBe("avg 2 h");
		expect(laneAvgText({ avgMs: null })).toBeNull();
		expect(laneAvgText(undefined)).toBeNull();
		expect(laneAvgTip({ p85Ms: 5 * HOUR, visits: 12 }, 14)).toBe(
			"p85 5 h · 12 visits in 14 days",
		);
		expect(laneAvgTip({ p85Ms: HOUR, visits: 1 }, 14)).toBe(
			"p85 1 h · 1 visit in 14 days",
		);
	});

	it("has no banner without a bottleneck", () => {
		expect(bannerOf(null)).toBeNull();
	});

	it("links Needs you to the attention filter and explains To start", () => {
		expect(
			bannerOf({
				lane: LaneId.NeedsYou,
				reason: "x",
				cards: 3,
				waitMs: 9 * HOUR,
			}),
		).toEqual({
			text: "Bottleneck: Needs you — 3 cards wait 9 h on average. Clearing them moves the most work.",
			link: "Show them",
		});
		expect(
			bannerOf({ lane: LaneId.Start, reason: "x", cards: 4, waitMs: HOUR }),
		).toEqual({
			text: "Bottleneck: To start — 4 tasks wait for a free slot. Raise Max running or finish running ones.",
			link: null,
		});
		expect(
			bannerOf({ lane: LaneId.Working, reason: "x", cards: 2, waitMs: HOUR })
				?.link,
		).toBeNull();
	});

	it("prints throughput", () => {
		expect(throughputText(0)).toBe("0 done per day");
		expect(throughputText(1.5)).toBe("1.5 done per day");
	});
});
