import { describe, expect, it } from "vitest";
import { ALL_TRACKER_ID } from "../board/all-tracker.js";
import {
	SettingsMode,
	searchExpanded,
	settingsMode,
	VIEW_ORDER,
	viewKey,
	waitingTotal,
} from "./toolbar-row.js";

describe("VIEW_ORDER", () => {
	it("puts Focus first, then Board, List and Activity", () => {
		expect(VIEW_ORDER).toEqual(["focus", "board", "list", "activity"]);
	});

	it("names each view's shortcut letter", () => {
		expect(VIEW_ORDER.map(viewKey)).toEqual(["f", "b", "l", "a"]);
	});
});

describe("waitingTotal", () => {
	it("adds needs you, review and questions", () => {
		expect(waitingTotal({ needsYou: 3, review: 2, questions: 1 })).toBe(6);
	});

	it("counts a missing review or questions as none", () => {
		expect(waitingTotal({ needsYou: 4 })).toBe(4);
		expect(waitingTotal({ needsYou: 0, review: 0, questions: 0 })).toBe(0);
	});
});

describe("searchExpanded", () => {
	it("is open while focused or while it has text", () => {
		expect(searchExpanded(true, "")).toBe(true);
		expect(searchExpanded(false, "TPG")).toBe(true);
	});

	it("folds to the icon when empty and not focused", () => {
		expect(searchExpanded(false, "")).toBe(false);
	});
});

describe("settingsMode", () => {
	it("opens a project's own Settings", () => {
		expect(settingsMode("tracker-1")).toBe(SettingsMode.Open);
	});

	it("asks for a project on «Все проекты»", () => {
		expect(settingsMode(ALL_TRACKER_ID)).toBe(SettingsMode.Pick);
	});

	it("is off with no project", () => {
		expect(settingsMode(null)).toBe(SettingsMode.None);
	});
});
