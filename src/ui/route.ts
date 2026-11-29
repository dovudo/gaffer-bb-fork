import type { Tracker } from "../board/ui.js";
import { defaultTracker, trackerOfKey } from "./projects.js";
import type { Route, View } from "./types.js";

export const VIEWS: Record<View, string> = {
	focus: "Focus",
	list: "List",
	board: "Board",
	activity: "Activity",
};

export const VIEW_KEYS: Record<string, View> = {
	f: "focus",
	l: "list",
	b: "board",
	a: "activity",
};

export const isView = (value: unknown): value is View =>
	value === "focus" ||
	value === "list" ||
	value === "board" ||
	value === "activity";

const decode = (segment: string | undefined) => {
	if (!segment) {
		return null;
	}

	try {
		return decodeURIComponent(segment);
	} catch {
		return segment;
	}
};

export const parseRoute = (subPath: string): Route => {
	const parts = subPath.split("/");

	if (parts[0] === "task") {
		return { trackerId: null, view: null, taskKey: decode(parts[1]) };
	}

	const view = parts[1];

	return {
		trackerId: decode(parts[0]),
		view: isView(view) ? view : null,
		taskKey: parts[2] === "task" ? decode(parts[3]) : null,
	};
};

export const routePath = (
	trackerId: string,
	view: View,
	taskKey: string | null,
) => {
	const base = `${encodeURIComponent(trackerId)}/${view}`;

	return taskKey === null
		? base
		: `${base}/task/${encodeURIComponent(taskKey)}`;
};

// The routed tracker, else the task key's project, else defaultTracker ("all projects" when there are
// several).
export const pickTracker = (trackers: readonly Tracker[], route: Route) =>
	trackers.find((item) => item.id === route.trackerId) ??
	(route.taskKey === null
		? undefined
		: trackerOfKey(trackers, route.taskKey)) ??
	defaultTracker(trackers);

export const needsCanonical = (route: Route, tracker: Tracker | null) =>
	tracker !== null && (route.trackerId !== tracker.id || route.view === null);
