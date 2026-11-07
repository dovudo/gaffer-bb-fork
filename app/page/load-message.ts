import type { BoardPageProps } from "./types.js";

export const loadMessage = (props: BoardPageProps) =>
	props.loadError ??
	(props.trackers?.length === 0 ? "No trackers linked to a bb project." : null);
