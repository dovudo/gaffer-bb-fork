import { describe, expect, it } from "vitest";
import { ALL_TRACKER, Column, type Tracker } from "../board/ui.js";
import { isFiltered } from "./filter-rows.js";
import {
	activeChips,
	applyFilters,
	NO_FILTERS,
	toggleFilter,
} from "./filters.js";
import { NEEDS_YOU_STAGES, needsYou, needsYouLane } from "./needs-you.js";
import { newTaskProject } from "./project-pick.js";
import { defaultTracker, realTrackers, trackerOfKey } from "./projects.js";
import { parseRoute, pickTracker } from "./route.js";

const tracker = (prefix: string, configured?: boolean): Tracker => ({
	id: `id-${prefix}`,
	prefix,
	projectId: `proj_${prefix}`,
	projectName: prefix,
	...(configured === undefined ? {} : { configured }),
});
const ALL: Tracker = { ...ALL_TRACKER };
const GDM2 = tracker("GDM2", true);
const TPOPS = tracker("TPOPS", false);

describe("trackers", () => {
	it("opens all projects by default when there are several, else the only one", () => {
		expect(defaultTracker([ALL, GDM2, TPOPS])?.id).toBe("all");
		expect(defaultTracker([ALL, GDM2])?.id).toBe(GDM2.id);
		expect(defaultTracker([ALL])?.id).toBe("all");
		expect(defaultTracker([])).toBe(null);
		expect(realTrackers([ALL, GDM2]).map((item) => item.prefix)).toEqual([
			"GDM2",
		]);
	});

	it("keeps a routed tracker, including all, through a reload", () => {
		const trackers = [ALL, GDM2, TPOPS];

		expect(pickTracker(trackers, parseRoute("all/board"))?.id).toBe("all");
		expect(pickTracker(trackers, parseRoute(`${TPOPS.id}/list`))?.id).toBe(
			TPOPS.id,
		);
		expect(pickTracker(trackers, parseRoute("gone/list"))?.id).toBe("all");
		expect(pickTracker(trackers, parseRoute("task/TPOPS-4"))?.id).toBe(
			TPOPS.id,
		);
		expect(trackerOfKey(trackers, "gdm2-1")?.id).toBe(GDM2.id);
		expect(trackerOfKey(trackers, "ALL-1")).toBeUndefined();
	});

	it("picks the new task's project: the last used, else the first configured, else the first", () => {
		expect(newTaskProject([ALL, TPOPS, GDM2], TPOPS.id)?.id).toBe(TPOPS.id);
		expect(newTaskProject([ALL, TPOPS, GDM2], "gone")?.id).toBe(GDM2.id);
		expect(newTaskProject([ALL, TPOPS], null)?.id).toBe(TPOPS.id);
		expect(newTaskProject([ALL], null)).toBe(null);
	});
});

const row = (key: string, trackerId: string, column: Column) => ({
	key,
	title: key,
	tracker: trackerId,
	column,
	stage: column,
	attention: column === Column.Review || column === Column.NeedsHuman,
	priority: "none",
	labels: [],
});

describe("project and attention filters", () => {
	const rows = [
		row("GDM2-1", GDM2.id, Column.Review),
		row("TPOPS-1", TPOPS.id, Column.Backlog),
		row("GDM2-2", GDM2.id, Column.NeedsHuman),
		row("X-1", "id-X", Column.Building),
	];
	const keys = (filters: typeof NO_FILTERS) =>
		applyFilters(rows, filters).map((item) => item.key);

	it("narrows to the toggled projects, several at once, and a second toggle drops one", () => {
		const one = toggleFilter(NO_FILTERS, "project", TPOPS.id);
		const two = toggleFilter(one, "project", "id-X");

		expect(keys(one)).toEqual(["TPOPS-1"]);
		expect(keys(two)).toEqual(["TPOPS-1", "X-1"]);
		expect(toggleFilter(two, "project", TPOPS.id).projects).toEqual(["id-X"]);
		expect(isFiltered(one)).toBe(true);
		expect(activeChips(one)).toEqual([{ kind: "project", value: TPOPS.id }]);
	});

	it("shows only the cards that need a person, with the epic filter still on top", () => {
		const attention = toggleFilter(NO_FILTERS, "attention");

		expect(keys(attention)).toEqual(["GDM2-1", "GDM2-2"]);
		expect(keys({ ...attention, epic: "GDM2-2" })).toEqual(["GDM2-2"]);
		expect(toggleFilter(attention, "attention").attention).toBe(false);
		expect(isFiltered(attention)).toBe(true);
	});

	it("counts review and needs-human cards as needing you", () => {
		expect(rows.filter(needsYou).map((item) => item.key)).toEqual([
			"GDM2-1",
			"GDM2-2",
		]);
		expect(NEEDS_YOU_STAGES).toEqual(["review", "pr_open", "needs_human"]);
	});
});

describe("pull request stage", () => {
	it("counts a pr_open card as needing you although its stored column is stale", () => {
		expect(needsYou({ attention: true })).toBe(true);
		expect(needsYou({ attention: false })).toBe(false);
	});

	it("puts pr_open in the lane between review and needs_human", () => {
		expect(
			needsYouLane([
				"backlog",
				"review",
				"pr_open",
				"needs_human",
				"merging",
				"done",
			]),
		).toEqual({
			order: ["backlog", "review", "pr_open", "needs_human", "merging", "done"],
			lane: ["review", "pr_open", "needs_human"],
		});
	});
});

describe("needsYouLane", () => {
	it("moves needs_human next to review so they form one lane", () => {
		expect(
			needsYouLane(["backlog", "review", "merging", "needs_human", "done"]),
		).toEqual({
			order: ["backlog", "review", "needs_human", "merging", "done"],
			lane: ["review", "needs_human"],
		});
	});

	it("keeps the order and forms no lane with fewer than two such stages", () => {
		expect(needsYouLane(["backlog", "review", "done"])).toEqual({
			order: ["backlog", "review", "done"],
			lane: [],
		});
	});
});
