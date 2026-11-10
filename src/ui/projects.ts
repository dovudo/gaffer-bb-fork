import { ALL_TRACKER_ID, type Tracker } from "../board/ui.js";

// The real projects of the `projects` list, without the virtual "all" tracker.
export const realTrackers = (trackers: readonly Tracker[]) =>
	trackers.filter((tracker) => tracker.id !== ALL_TRACKER_ID);

// What a bare route opens: "all projects" when there is more than one real project, else the only one.
export const defaultTracker = (trackers: readonly Tracker[]) => {
	const real = realTrackers(trackers);
	const all = trackers.find((tracker) => tracker.id === ALL_TRACKER_ID);

	return (real.length > 1 ? all : real[0]) ?? trackers[0] ?? null;
};

// The project a task key belongs to, by its prefix (`GDM2-3` → the GDM2 tracker).
export const trackerOfKey = (trackers: readonly Tracker[], taskKey: string) => {
	const prefix = taskKey.split("-")[0]?.toUpperCase();

	return realTrackers(trackers).find((tracker) => tracker.prefix === prefix);
};
