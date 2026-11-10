import { describe, expect, it } from "vitest";
import {
	chipLabel,
	chipText,
	clip,
	cycleBadges,
	progressPercent,
	progressText,
	roundText,
	sparkLabel,
	sparkPoints,
	waitIn,
	waitLine,
} from "./cycle.js";

describe("round and progress text", () => {
	it("says which round of how many", () => {
		expect(roundText({ round: 2, maxRounds: 6 })).toBe("Round 2 of 6");
		expect(roundText({ round: 0, maxRounds: 6 })).toBe("Round 1 of 6");
	});

	it("gives the percent as a whole number between 0 and 100", () => {
		expect(progressPercent({ passed: 3, total: 4 })).toBe(75);
		expect(progressPercent({ passed: 1, total: 3 })).toBe(33);
		expect(progressPercent({ passed: 2, total: 3 })).toBe(67);
		expect(progressPercent({ passed: 0, total: 0 })).toBe(0);
		expect(progressPercent({ passed: 5, total: 4 })).toBe(100);
	});

	it("shows the numbers next to the bar", () => {
		expect(progressText({ passed: 3, total: 4 })).toBe("3 of 4 passed");
	});

	it("makes the list chip and its spoken label", () => {
		const brief = { round: 2, maxRounds: 6, passed: 3, total: 4 };

		expect(chipText(brief)).toBe("r2/6 · 3/4");
		expect(chipText({ ...brief, round: 0 })).toBe("r1/6 · 3/4");
		expect(chipLabel(brief)).toBe("Round 2 of 6, 3 of 4 criteria passed");
	});
});

describe("clip", () => {
	it("keeps a short text and trims its ends", () => {
		expect(clip("  fine  ", 10)).toBe("fine");
		expect(clip("1234567890", 10)).toBe("1234567890");
	});

	it("cuts a long text to the limit with an ellipsis as the last character", () => {
		const cut = clip("x".repeat(500), 400);

		expect(cut).toHaveLength(400);
		expect(cut.endsWith("…")).toBe(true);
		expect(clip("abc def ghi", 8)).toBe("abc def…");
	});
});

describe("badges", () => {
	it("says in words what is wrong and nothing when all is well", () => {
		expect(cycleBadges({ stalled: 0, majorDrift: 0 })).toEqual([]);
		expect(cycleBadges({ stalled: 1, majorDrift: 0 })).toEqual([
			{ kind: "stalled", text: "Stalled: no progress for 1 round" },
		]);
		expect(cycleBadges({ stalled: 2, majorDrift: 2 })).toEqual([
			{ kind: "stalled", text: "Stalled: no progress for 2 rounds" },
			{ kind: "drift", text: "Drift: out of scope for 2 rounds in a row" },
		]);
	});
});

describe("sparkline", () => {
	it("puts the total at the top and zero at the bottom", () => {
		expect(sparkPoints([0, 2, 4], 4, 40, 10)).toEqual([
			{ x: 0, y: 10 },
			{ x: 20, y: 5 },
			{ x: 40, y: 0 },
		]);
	});

	it("centers a single point and survives an empty contract", () => {
		expect(sparkPoints([1], 2, 40, 10)).toEqual([{ x: 20, y: 5 }]);
		expect(sparkPoints([0, 0], 0, 40, 10).map((point) => point.y)).toEqual([
			10, 10,
		]);
		expect(sparkPoints([], 4, 40, 10)).toEqual([]);
	});

	it("has a spoken label", () => {
		expect(sparkLabel([])).toBe("No rounds judged yet");
		expect(sparkLabel([0, 2])).toBe("Criteria passed after each round: 0, 2");
	});
});

describe("waiting", () => {
	it("says how long is left", () => {
		const now = 1_000_000_000;

		expect(waitIn(now - 5, now)).toBe("due now");
		expect(waitIn(now + 20 * 60_000, now)).toBe("in 20 min");
		expect(waitIn(now + 10_000, now)).toBe("in 1 min");
		expect(waitIn(now + 3 * 3_600_000, now)).toBe("in 3 h");
	});

	it("names what is checked after the wait", () => {
		expect(waitLine("Nov 11, 09:00", "the report")).toBe(
			"Waiting until Nov 11, 09:00, then it checks: the report",
		);
		expect(waitLine("Nov 11, 09:00", null)).toBe("Waiting until Nov 11, 09:00");
	});
});
