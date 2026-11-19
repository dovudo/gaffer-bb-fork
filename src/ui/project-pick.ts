import { isAllTracker, type Tracker } from "../board/ui.js";
import { noNewTasks } from "./project-health.js";

// The projects a person may start work in: real, not archived (the server already hides archived ones).
export const pickable = (trackers: readonly Tracker[]) =>
	trackers.filter((tracker) => !isAllTracker(tracker.id) && !tracker.archived);

// A picker entry, disabled when the project's bb project is gone or its tasks come from Hermes.
export const pickerOption = (tracker: Tracker) => {
	const machine = tracker.machine?.id ? ` · ${tracker.machine.name}` : "";
	const unset = tracker.configured === false ? " (not set up)" : "";
	const blocked = noNewTasks(tracker);

	return {
		value: tracker.id,
		label: `${tracker.prefix} · ${tracker.projectName}${machine}${unset}${blocked ? ` ${blocked}` : ""}`,
		disabled: blocked !== null,
	};
};

// The project a new task goes to: the last one used while it is healthy and listed, else the first healthy
// configured one, else the first healthy one; null when none is.
export const newTaskProject = (
	trackers: readonly Tracker[],
	lastUsed: string | null,
) => {
	const healthy = pickable(trackers).filter(
		(tracker) => noNewTasks(tracker) === null,
	);

	return (
		healthy.find((tracker) => tracker.id === lastUsed) ??
		healthy.find((tracker) => tracker.configured === true) ??
		healthy[0] ??
		null
	);
};
