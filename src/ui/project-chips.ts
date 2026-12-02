import type { Tracker } from "../board/ui.js";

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
