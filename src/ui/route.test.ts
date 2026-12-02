import { expect, it } from "vitest";
import type { Tracker } from "../board/ui.js";
import {
	isView,
	needsCanonical,
	parseRoute,
	pickTracker,
	routePath,
	VIEW_KEYS,
} from "./route.js";

const tracker = (id: string): Tracker => ({
	id,
	prefix: id,
	projectId: id,
	projectName: id,
});

it("parseRoute reads tracker, view and task", () => {
	expect(parseRoute("BBP/board/task/BBP-3")).toEqual({
		trackerId: "BBP",
		view: "board",
		taskKey: "BBP-3",
	});
	expect(parseRoute("BBP/activity")).toEqual({
		trackerId: "BBP",
		view: "activity",
		taskKey: null,
	});
	expect(parseRoute("")).toEqual({
		trackerId: null,
		view: null,
		taskKey: null,
	});
});

it("parseRoute reads a bare task link and an unknown view", () => {
	expect(parseRoute("task/BBP-7")).toEqual({
		trackerId: null,
		view: null,
		taskKey: "BBP-7",
	});
	expect(parseRoute("BBP/grid")).toEqual({
		trackerId: "BBP",
		view: null,
		taskKey: null,
	});
});

it("parseRoute keeps a segment that does not decode", () => {
	expect(parseRoute("task/%E0%A4%A").taskKey).toBe("%E0%A4%A");
});

it("routePath round-trips through parseRoute, encoding the segments", () => {
	const path = routePath("a/b", "list", "X 1");
	expect(path).toBe("a%2Fb/list/task/X%201");
	expect(parseRoute(path)).toEqual({
		trackerId: "a/b",
		view: "list",
		taskKey: "X 1",
	});
	expect(routePath("BBP", "board", null)).toBe("BBP/board");
});

it("pickTracker prefers the routed tracker, then the task key's prefix, then the first", () => {
	const trackers = [tracker("AAA"), tracker("BBP")];
	expect(pickTracker(trackers, parseRoute("BBP/list"))?.id).toBe("BBP");
	expect(pickTracker(trackers, parseRoute("task/BBP-2"))?.id).toBe("BBP");
	expect(pickTracker(trackers, parseRoute("ZZZ/list"))?.id).toBe("AAA");
	expect(pickTracker([], parseRoute(""))).toBe(null);
});

it("needsCanonical rewrites a partial route once a tracker is known", () => {
	expect(needsCanonical(parseRoute("task/BBP-2"), tracker("BBP"))).toBe(true);
	expect(needsCanonical(parseRoute("BBP"), tracker("BBP"))).toBe(true);
	expect(needsCanonical(parseRoute("ZZZ/list"), tracker("AAA"))).toBe(true);
	expect(
		needsCanonical(parseRoute("BBP/list/task/BBP-2"), tracker("BBP")),
	).toBe(false);
	expect(needsCanonical(parseRoute(""), null)).toBe(false);
});

it("isView accepts the four views only", () => {
	expect(isView("list")).toBe(true);
	expect(isView("board")).toBe(true);
	expect(isView("activity")).toBe(true);
	expect(isView("task")).toBe(false);
	expect(isView(null)).toBe(false);
});

it("reads Focus as a view, with its letter", () => {
	expect(isView("focus")).toBe(true);
	expect(parseRoute("BBP/focus").view).toBe("focus");
	expect(VIEW_KEYS.f).toBe("focus");
});
