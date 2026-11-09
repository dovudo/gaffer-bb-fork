import type { Engine } from "../engine/index.js";
import type { Project, Store } from "../store/index.js";

// What `project link` needs: the store, the engine (null while it starts) and, when wired, the lookup
// of the hosts that hold a source of a bb project.
export type LinkDeps = {
	store: Pick<Store, "listTasks" | "getSettings" | "setBbProjectId">;
	engine: () => Engine | null;
	sourceHosts?: (bbProjectId: string, signal: AbortSignal) => Promise<string[]>;
};

export enum LinkRefusal {
	BadId = "invalid_bb_project",
	Unreadable = "bb_project_unreadable",
	Busy = "project_busy",
	EngineStarting = "engine_starting",
	NotFound = "project_not_found",
}

export type LinkResult =
	| {
			ok: true;
			project: Project;
			// False when the project already pointed at that bb project.
			changed: boolean;
			// Set when the project's machine has no source in the new bb project; the link still stands.
			warning: string | null;
	  }
	| { ok: false; code: LinkRefusal; message: string };
