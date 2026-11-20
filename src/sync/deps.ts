import type { Priority, Store } from "../store/index.js";
import type { LinearPort } from "./linear/index.js";

export type Kv = {
	get: <T>(key: string) => Promise<T | undefined>;
	set: (key: string, value: unknown) => Promise<void>;
};

export type SyncDeps = {
	store: Pick<
		Store,
		| "syncItem"
		| "addSyncItem"
		| "setSyncSnapshot"
		| "decideSyncItem"
		| "setSyncClosedNoted"
		| "removePendingSyncItem"
		| "listSyncItems"
		| "listSyncByStatus"
		| "syncItemOfTask"
		| "listTasks"
		| "listProjects"
		| "getTaskById"
		| "addComment"
	>;
	linear: LinearPort;
	kv: Kv;
	// The plugin setting `syncLinearProjects` (TEAM=PREFIX pairs), read at call time.
	teamProjects: () => Promise<string>;
	// The board's ordinary create, in the backlog of the project.
	createTask: (input: {
		projectId: string;
		title: string;
		description: string;
		priority: Priority;
		labels: string[];
	}) => Promise<{ id: string; key: string }>;
	now: () => number;
	warn: (message: string) => void;
	// Publishes gaffer-changed.
	changed: () => void;
};
