import { layoutFor } from "./active-spec.js";
import { ALL_TRACKER_ID } from "./all-tracker.js";
import { boardRows } from "./board-rows.js";
import { mergeLayouts } from "./layout-merge.js";
import type { BoardLayout } from "./schema-layout.js";
import type { BoardRow } from "./schema-row.js";
import type { BoardPorts } from "./types.js";

// The projects the "all" tracker serves: archived ones are left out (ADR 0058).
const projectIds = (ports: BoardPorts) =>
	ports.store.listActiveProjects().map((project) => project.id);

// The board of one project, or every project's rows in project order for the virtual tracker; each row's
// `tracker` stays its own project.
export const boardOf = async (
	ports: BoardPorts,
	trackerId: string,
): Promise<BoardRow[]> => {
	if (trackerId !== ALL_TRACKER_ID) {
		return boardRows(ports, trackerId);
	}

	const boards = await Promise.all(
		projectIds(ports).map((projectId) => boardRows(ports, projectId)),
	);

	return boards.flat();
};

// The layout of one project, or mergeLayouts over every project's readable layout. A project whose
// layout cannot be read is skipped with a warning; when none can be, the first reason is thrown.
export const layoutOfTracker = (
	ports: BoardPorts,
	trackerId: string,
): BoardLayout => {
	if (trackerId !== ALL_TRACKER_ID) {
		return layoutFor(ports, trackerId);
	}

	const layouts: BoardLayout[] = [];
	const errors: unknown[] = [];

	for (const projectId of projectIds(ports)) {
		try {
			layouts.push(layoutFor(ports, projectId));
		} catch (error) {
			errors.push(error);
			ports.warn(`layout of ${projectId}: ${String(error)}`);
		}
	}

	if (layouts.length === 0 && errors.length > 0) {
		throw errors[0];
	}

	return mergeLayouts(layouts);
};
