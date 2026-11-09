import type { Git } from "../git/index.js";
import type { Scripts } from "../script/index.js";
import type { Settings } from "../settings/index.js";
import type { Store } from "../store/index.js";
import type { Threads } from "../threads/index.js";

// What effects need from the outside; later stages add real implementations.
export type TaskThreads = {
	stopTaskThreads: (taskId: string) => Promise<void>;
};

// The task's key, its project's prefix, and the default source path of its linked bb project, if any.
export type Projects = {
	locate: (
		taskId: string,
		signal: AbortSignal,
	) => Promise<{ key: string; prefix: string; repoPath: string | null }>;
};

export type PortStore = Pick<
	Store,
	| "getTaskById"
	| "getProject"
	| "getPreset"
	| "listComments"
	| "attachThread"
	| "listTaskThreads"
	| "getThread"
	| "setLiveStatus"
	| "recordThreadTokens"
>;

export type Ports = {
	threads: TaskThreads;
	agents: Threads;
	store: PortStore;
	// `author` defaults to Gaffer; the AI review signs its own comments.
	comment: (taskId: string, body: string, author?: string) => void;
	projects: Projects;
	git: Git;
	// Runs custom effects in a child process (ADR 0034).
	scripts: Scripts;
	// Settings of the task's project, by plugin store task id; throws when not configured or invalid.
	settings: (taskId: string) => Settings;
	// The ports of one task, on its project's machine (git, scripts, agents); absent means these ports.
	route?: (taskId: string) => Ports;
};
