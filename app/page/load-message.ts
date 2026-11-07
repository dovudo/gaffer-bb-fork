import { realTrackers } from "../../src/ui/index.js";
import type { BoardPageProps } from "./types.js";

// The virtual "all projects" tracker alone is no project.
export const loadMessage = (props: BoardPageProps) =>
	props.loadError ??
	(props.trackers !== null && realTrackers(props.trackers).length === 0
		? "No trackers linked to a bb project."
		: null);
