import type { Detached } from "../detached/index.js";
import type { Git } from "../git/index.js";
import type { Catalog, ModelChoice } from "../import/index.js";
import type { MachineLocks } from "../machine-lock/index.js";
import type { Applies } from "../precheck/index.js";
import type { ReviewerHealthPort } from "../reviewer-health/index.js";
import type { Scripts } from "../script/index.js";
import type { Store } from "../store/index.js";
import type { Threads } from "../threads/index.js";
import type { TaskSettings } from "./types.js";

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
	// The bb hosts that hold a source of the task's linked bb project (ADR 0049); absent skips the machine
	// guard (src/effects/link-guard.ts). Throws when bb cannot read the project.
	sourceHosts?: (
		taskId: string,
		signal: AbortSignal,
	) => Promise<{
		prefix: string;
		bbProjectId: string | null;
		hostIds: string[];
	}>;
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
	| "getPlanData"
	| "savePlanData"
	| "planChildId"
	| "createPlanChild"
	| "addEdge"
	| "setAutostart"
	| "getContractData"
	| "addContractData"
	| "saveContractData"
	| "getVerdictData"
	| "armVerdict"
	| "clearVerdict"
	| "addOwnerQuestion"
	| "listOwnerQuestions"
	| "answerOpenBlocking"
	| "getGoalBranch"
	| "putGoalBranch"
	| "saveGoalState"
	| "listTasks"
	| "setTaskTouches"
	| "setChangedFiles"
	| "changedFilesOf"
	| "recordReviewReturn"
	| "clearReviewReturn"
	| "taskPresetOverride"
>;

// What the planner needs from the plugin: its models in order of preference, what bb offers, the task limit.
export type Plans = {
	models: () => Promise<ModelChoice[]>;
	catalog: Catalog;
	maxTasks: () => Promise<number>;
};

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
	settings: (taskId: string) => TaskSettings;
	plans: Plans;
	// The wall clock in milliseconds; absent is Date.now (tests fix it).
	now?: () => number;
	// Reviewers that are down (ADR 0076); absent records and holds nothing.
	reviewers?: ReviewerHealthPort;
	// The marks of the check before Review the task's pinned flow can earn (ADR 0083); absent counts every mark.
	marksApply?: (pin: number | null | undefined) => Applies;
	// The names of bb machines, for the line that closes a wait for the machine (ADR 0087); absent shows ids.
	machines?: { name: (hostId: string) => Promise<string | null> };
	// Heavy steps (checks, install) run one at a time per machine (ADR 0088); absent runs them at once.
	locks?: MachineLocks;
	// Checks and the install run detached on the machine and are polled (ADR 0089); absent runs them as one call.
	detached?: Detached;
	// The ports of one task, on its project's machine (git, scripts, agents); absent means these ports.
	route?: (taskId: string) => Ports;
};
