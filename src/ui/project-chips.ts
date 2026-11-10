import type { Tracker } from "../board/ui.js";
import type { ProjectCounts } from "./project-counts.js";

// Up to this many projects, every one gets a chip; with more, five chips and a "+N" menu (ADR 0058).
export const CHIP_ROW_LIMIT = 6;
export const CHIPS_SHOWN = 5;

const openOf = (counts: ProjectCounts, tracker: Tracker) =>
	counts[tracker.id]?.open ?? 0;

// The chips to show and the projects left for the menu. Shown are the selected projects, then the ones with
// most open tasks (ties keep list order) up to five; both lists keep the projects' own order, so a chip does
// not jump when a count changes.
export const splitChips = (
	trackers: readonly Tracker[],
	counts: ProjectCounts,
	selected: readonly string[],
) => {
	if (trackers.length <= CHIP_ROW_LIMIT) {
		return { shown: [...trackers], more: [] };
	}

	const chosen = new Set(selected);
	const busiest = trackers
		.filter((tracker) => !chosen.has(tracker.id))
		.map((tracker, index) => ({ tracker, index }))
		.sort(
			(left, right) =>
				openOf(counts, right.tracker) - openOf(counts, left.tracker) ||
				left.index - right.index,
		);

	for (const { tracker } of busiest.slice(
		0,
		Math.max(0, CHIPS_SHOWN - chosen.size),
	)) {
		chosen.add(tracker.id);
	}

	return {
		shown: trackers.filter((tracker) => chosen.has(tracker.id)),
		more: trackers.filter((tracker) => !chosen.has(tracker.id)),
	};
};

// The menu's search: prefix, name or bb project id contains the text, case-insensitive.
export const searchProjects = (trackers: readonly Tracker[], query: string) => {
	const text = query.trim().toLowerCase();

	return text === ""
		? [...trackers]
		: trackers.filter((tracker) =>
				[tracker.prefix, tracker.projectName, tracker.projectId].some((field) =>
					field.toLowerCase().includes(text),
				),
			);
};

// The option the arrow keys move to; Home and End jump. Stays inside the list.
export const stepOption = (current: number, key: string, length: number) => {
	if (length === 0) {
		return -1;
	}

	if (key === "ArrowDown") {
		return Math.min(current + 1, length - 1);
	}

	if (key === "ArrowUp") {
		return Math.max(current - 1, 0);
	}

	if (key === "Home") {
		return 0;
	}

	return key === "End" ? length - 1 : current;
};
