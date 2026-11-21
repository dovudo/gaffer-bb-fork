import { describe, expect, it } from "vitest";
import { NO_FILTERS } from "./filters.js";
import { LaneId } from "./lane-table.js";
import {
	filterCount,
	laneWaitText,
	noticesLine,
	pickerLabel,
	runEnded,
	waitRu,
} from "./toolbar.js";

const tpg = { prefix: "TPG", projectName: "TruckPanel Gaffer" };
const HOUR = 3_600_000;

describe("pickerLabel", () => {
	it("names the project of its own board", () => {
		expect(pickerLabel(tpg, false, [])).toBe("TPG · TruckPanel Gaffer");
	});

	it("says all projects while the board is not narrowed", () => {
		expect(pickerLabel(null, true, [])).toBe("Все проекты");
	});

	it("names up to two picked projects and counts the rest", () => {
		expect(pickerLabel(null, true, [{ prefix: "HRM" }])).toBe("HRM");
		expect(
			pickerLabel(null, true, [{ prefix: "HRM" }, { prefix: "TPG" }]),
		).toBe("HRM, TPG");
		expect(
			pickerLabel(null, true, [
				{ prefix: "HRM" },
				{ prefix: "TPG" },
				{ prefix: "OC" },
				{ prefix: "TP" },
			]),
		).toBe("HRM, TPG +2");
	});
});

describe("filterCount", () => {
	it("counts the filters behind the button only", () => {
		expect(filterCount(NO_FILTERS)).toBe(0);
		expect(
			filterCount({
				...NO_FILTERS,
				priority: "high",
				hideClosed: true,
				text: "x",
				attention: true,
			}),
		).toBe(2);
		expect(
			filterCount({
				...NO_FILTERS,
				priority: "high",
				label: "ui",
				hideClosed: true,
			}),
		).toBe(3);
	});
});

describe("noticesLine", () => {
	it("says how many notices are folded, in Russian word forms", () => {
		expect(noticesLine(2)).toBe("2 предупреждения");
		expect(noticesLine(5)).toBe("5 предупреждений");
		expect(noticesLine(21)).toBe("21 предупреждение");
	});
});

describe("laneWaitText", () => {
	const needsYou = {
		lane: LaneId.NeedsYou,
		reason: "x",
		cards: 16,
		waitMs: 22.4 * HOUR,
	};

	it("says how long the bottleneck's cards wait, in its own lane only", () => {
		expect(laneWaitText(needsYou, LaneId.NeedsYou)).toBe("ждут в среднем 22 ч");
		expect(laneWaitText(needsYou, LaneId.Working)).toBeNull();
		expect(laneWaitText(null, LaneId.NeedsYou)).toBeNull();
	});

	it("says To start's cards wait for a slot", () => {
		expect(
			laneWaitText({ ...needsYou, lane: LaneId.Start }, LaneId.Start),
		).toBe("ждут свободного слота");
	});
});

describe("waitRu", () => {
	it("says minutes, hours, then days", () => {
		expect(waitRu(20 * 60_000)).toBe("20 мин");
		expect(waitRu(5 * HOUR)).toBe("5 ч");
		expect(waitRu(72 * HOUR)).toBe("3 д");
	});
});

describe("runEnded", () => {
	it("is true only when a run that went has stopped", () => {
		expect(runEnded(true, false)).toBe(true);
		expect(runEnded(true, true)).toBe(false);
		expect(runEnded(false, false)).toBe(false);
	});
});
