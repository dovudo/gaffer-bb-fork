import type { Tracker } from "../board/ui.js";
import { isAllTracker } from "../board/ui.js";

// The Projects panel's two lists: active projects, and archived ones (only when `projects` was asked for them).
export const managerLists = (trackers: readonly Tracker[]) => {
	const real = trackers.filter((tracker) => !isAllTracker(tracker.id));

	return {
		active: real.filter((tracker) => !tracker.archived),
		archived: real.filter((tracker) => tracker.archived === true),
	};
};

// Whether Delete is offered: the project is archived and has no task at all (the server decides again).
export const canDelete = (tracker: Pick<Tracker, "archived" | "taskCount">) =>
	tracker.archived === true && tracker.taskCount === 0;

// Why Delete is not offered, for a tooltip; null when it is.
export const deleteBlock = (
	tracker: Pick<Tracker, "archived" | "taskCount">,
) => {
	if (tracker.archived !== true) {
		return "Archive the project first";
	}

	const count = tracker.taskCount;

	return count === 0 || count === undefined
		? null
		: `The project still has ${count} task${count === 1 ? "" : "s"}; only a project with no tasks can be deleted`;
};

// The bb projects a project may be relinked to: every other one, the current link marked.
export const relinkChoices = (
	bbProjects: readonly { id: string; name: string; hostName: string | null }[],
	currentId: string,
) =>
	bbProjects.map((project) => ({
		id: project.id,
		label: `${project.name}${project.hostName ? ` · ${project.hostName}` : ""}${project.id === currentId ? " (current)" : ""}`,
		current: project.id === currentId,
	}));
