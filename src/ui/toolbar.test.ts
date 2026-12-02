import { describe, expect, it } from "vitest";
import { NO_FILTERS } from "./filters.js";
import { LaneId } from "./lane-table.js";
import {
	filterCount,
	laneFigure,
	noticesLine,
	pickerLabel,
	runEnded,
} from "./toolbar.js";

const tpg = { prefix: "TPG", projectName: "ExampleProject Gaffer" };
const HOUR = 3_600_000;

describe("pickerLabel", () => {
	it("names the project of its own board", () => {
		expect(pickerLabel(tpg, false, [])).toBe("TPG · ExampleProject Gaffer");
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

describe("laneFigure", () => {
	const needsYou = {
		lane: LaneId.NeedsYou,
		reason: "x",
		cards: 16,
		waitMs: 22 * HOUR,
	};

	it("is one figure: the bottleneck's wait in its own lane, else the lane's usual time", () => {
		expect(laneFigure({ avgMs: 2 * HOUR }, needsYou, LaneId.NeedsYou)).toEqual({
			text: "avg 22 h",
			hot: true,
		});
		expect(laneFigure({ avgMs: 2 * HOUR }, needsYou, LaneId.Working)).toEqual({
			text: "avg 2 h",
			hot: false,
		});
		expect(laneFigure(undefined, null, LaneId.Working)).toBeNull();
	});

	it("says To start has no free slot", () => {
		expect(
			laneFigure(undefined, { ...needsYou, lane: LaneId.Start }, LaneId.Start),
		).toEqual({ text: "no free slot", hot: true });
	});
});

describe("runEnded", () => {
	it("is true only when a run that went has stopped", () => {
		expect(runEnded(true, false)).toBe(true);
		expect(runEnded(true, true)).toBe(false);
		expect(runEnded(false, false)).toBe(false);
	});
});
