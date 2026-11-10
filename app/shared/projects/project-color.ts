import type { Tracker } from "../../../src/board/ui.js";
import {
	projectColor,
	realTrackers,
	trackerColor,
} from "../../../src/ui/index.js";

// One project as the "all projects" board marks it: prefix, name and colour (tested in
// src/ui/project-color.test.ts: 40 projects get 40 noticeably different colours).
export interface ProjectTag {
	id: string;
	prefix: string;
	name: string;
	bbProjectId: string;
	color: string;
}

export { projectColor };

// Each real project with its colour: by the colour index the server gives (stable when another project is
// archived), else by its position in the list.
export const projectTags = (trackers: readonly Tracker[]): ProjectTag[] =>
	realTrackers(trackers).map((tracker, index) => ({
		id: tracker.id,
		prefix: tracker.prefix,
		name: tracker.projectName,
		bbProjectId: tracker.projectId,
		color: trackerColor(tracker, index),
	}));

// A soft fill of the colour for chips and the attention lane.
export const tint = (color: string, percent: number) =>
	`color-mix(in srgb, ${color} ${percent}%, transparent)`;
