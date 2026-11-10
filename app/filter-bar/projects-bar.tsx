import type { ReactNode } from "react";
import type { Filters } from "../../src/ui/index.js";
import { ProjectsButton } from "../projects/index.js";
import { ProjectToggles } from "./project-toggles.js";

// The project chips (on the "all projects" board) and, next to them, the Projects manager button.
export const ProjectsBar = (props: {
	filters: Filters;
	setFilters: (filters: Filters) => void;
}): ReactNode => (
	<>
		<ProjectToggles filters={props.filters} setFilters={props.setFilters} />
		<ProjectsButton />
	</>
);
