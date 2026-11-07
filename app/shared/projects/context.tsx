import { createContext, type ReactNode, useContext, useMemo } from "react";
import { isAllTracker, type Tracker } from "../../../src/board/ui.js";
import { type ProjectTag, projectTags } from "./project-color.js";

export interface Projects {
	// The page shows the virtual "all projects" tracker.
	all: boolean;
	tags: readonly ProjectTag[];
	tagOf: (trackerId: string) => ProjectTag | undefined;
}

const NONE: Projects = { all: false, tags: [], tagOf: () => undefined };

const ProjectsContext = createContext<Projects>(NONE);

// The projects of the page and whether it shows all of them; cards read their tag from it.
export const ProjectsProvider = (props: {
	tracker: Tracker | null;
	trackers: readonly Tracker[] | null;
	children: ReactNode;
}) => {
	const { tracker, trackers } = props;
	const value = useMemo((): Projects => {
		const tags = projectTags(trackers ?? []);
		const byId = new Map(tags.map((tag) => [tag.id, tag]));

		return {
			all: isAllTracker(tracker?.id),
			tags,
			tagOf: (trackerId) => byId.get(trackerId),
		};
	}, [tracker, trackers]);

	return (
		<ProjectsContext.Provider value={value}>
			{props.children}
		</ProjectsContext.Provider>
	);
};

export const useProjects = () => useContext(ProjectsContext);
