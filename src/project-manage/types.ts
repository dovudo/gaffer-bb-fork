import type { Engine } from "../engine/index.js";
import type { Project, Store } from "../store/index.js";

export type ManageDeps = {
	store: Pick<
		Store,
		| "listTasks"
		| "setArchivedAt"
		| "renameProject"
		| "deleteProject"
		| "getProjectByPrefix"
		| "createProject"
	>;
	// null while the engine starts.
	engine: () => Engine | null;
};

export enum ManageRefusal {
	Busy = "project_busy",
	EngineStarting = "engine_starting",
	HasTasks = "project_has_tasks",
	NotArchived = "project_not_archived",
	NotFound = "project_not_found",
	BadName = "invalid_name",
	BadPrefix = "invalid_prefix",
	PrefixTaken = "prefix_taken",
}

export type Refused = { ok: false; code: ManageRefusal; message: string };

export type ProjectChange =
	| { ok: true; project: Project; changed: boolean }
	| Refused;

export const refuse = (code: ManageRefusal, message: string): Refused => ({
	ok: false,
	code,
	message,
});
