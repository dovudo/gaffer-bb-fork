// The virtual "all projects" tracker (FORK.md): board, layout and activity read every project; every other
// RPC naming a project refuses it with PICK_PROJECT. Browser-safe: no imports.
export const ALL_TRACKER_ID = "all";

export const ALL_TRACKER = Object.freeze({
	id: ALL_TRACKER_ID,
	prefix: "ALL",
	projectId: ALL_TRACKER_ID,
	projectName: "Все проекты",
});

export const PICK_PROJECT = "Gaffer: Выберите конкретный проект";

// The input fields that name one project across the contract: trackerId (board, setup), tracker (create)
// and projectId (config).
const PROJECT_FIELDS = ["trackerId", "tracker", "projectId"];

export const isAllTracker = (trackerId: string | null | undefined) =>
	trackerId === ALL_TRACKER_ID;

// Whether an RPC input names the virtual tracker in any project field.
export const namesAllTracker = (input: unknown) =>
	typeof input === "object" &&
	input !== null &&
	PROJECT_FIELDS.some(
		(field) =>
			Object.hasOwn(input, field) &&
			Reflect.get(input, field) === ALL_TRACKER_ID,
	);
