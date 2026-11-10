import { createContext, type ReactNode, useContext, useMemo } from "react";
import { isAllTracker, type Tracker } from "../../../src/board/ui.js";
import {
	type ProjectCounts,
	projectCounts,
	realTrackers,
} from "../../../src/ui/index.js";
import { type ProjectTag, projectTags } from "./project-color.js";

export interface Projects {
	// The page shows the virtual "all projects" tracker.
	all: boolean;
	tags: readonly ProjectTag[];
	tagOf: (trackerId: string) => ProjectTag | undefined;
	// The real, active projects as `projects` lists them (health, counts of tasks).
	trackers: readonly Tracker[];
	// Open and needs-you tasks per project, from the rows on the board (every project on "all").
	counts: ProjectCounts;
	// Fetches the project list again, after the Projects panel changed something.
	reload: () => void;
	// Opens the settings screen of a project, going to its board first when it is not the one shown.
	openSettings: (trackerId: string) => void;
}

const NONE: Projects = {
	all: false,
	tags: [],
	tagOf: () => undefined,
	trackers: [],
	counts: {},
	reload: () => {},
	openSettings: () => {},
};

const ProjectsContext = createContext<Projects>(NONE);

type BoardRows = Parameters<typeof projectCounts>[0];

// The projects of the page and whether it shows all of them; cards read their tag from it.
export const ProjectsProvider = (props: {
	tracker: Tracker | null;
	trackers: readonly Tracker[] | null;
	rows?: BoardRows | null;
	reload?: () => void;
	openSettings?: (trackerId: string) => void;
	children: ReactNode;
}) => {
	const { tracker, trackers, rows, reload, openSettings } = props;
	const value = useMemo((): Projects => {
		const tags = projectTags(trackers ?? []);
		const byId = new Map(tags.map((tag) => [tag.id, tag]));

		return {
			all: isAllTracker(tracker?.id),
			tags,
			tagOf: (trackerId) => byId.get(trackerId),
			trackers: realTrackers(trackers ?? []),
			counts: projectCounts(rows ?? []),
			reload: reload ?? (() => {}),
			openSettings: openSettings ?? (() => {}),
		};
	}, [tracker, trackers, rows, reload, openSettings]);

	return (
		<ProjectsContext.Provider value={value}>
			{props.children}
		</ProjectsContext.Provider>
	);
};

export const useProjects = () => useContext(ProjectsContext);
