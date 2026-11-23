import type {
	CallAnswer,
	CallOptions,
	CreateOptions,
	Flow,
	Task,
} from "gaffer";
import type { Detached } from "../detached/index.js";
import type { Plans } from "../effects/index.js";
import type { BoardData } from "../flow/index.js";
import type { Git } from "../git/index.js";
import type { MachineLocks } from "../machine-lock/index.js";
import type { PrWatchConfig } from "../pr/index.js";
import type { Health } from "../project-health/index.js";
import type { QueueConfig } from "../queue/index.js";
import type { HostCall } from "../remote/index.js";
import type { ReviewerHealthPort } from "../reviewer-health/index.js";
import type { StageRoles } from "../spec/index.js";
import type { Project, Task as StoreTask } from "../store/index.js";
import type { Threads } from "../threads/index.js";
import type { Versions } from "../versions/index.js";
import type { OutageState } from "./outage.js";
import type { EngineStore } from "./types-store.js";

// The part of the core the engine uses, with the flow's data type fixed.
export type EngineCore = {
	create: (
		definition: Flow<BoardData>,
		stageName: string,
		data: BoardData,
		options?: CreateOptions,
	) => Promise<string>;
	call: (
		taskId: string,
		effectName: string,
		options?: CallOptions,
	) => Promise<CallAnswer>;
	// Changes data only; the counter does not move.
	update: (
		taskId: string,
		change: (latest: BoardData) => BoardData,
	) => Promise<void>;
	getTask: (taskId: string) => Promise<Task<BoardData> | undefined>;
	listTasks: () => Promise<Task<BoardData>[]>;
};

// What the projection pass tells the plugin around it (ADR 0045): every projected task with the roles of its
// stage under the task's own pin, then the end of the pass. Errors in either are reported and
// never stop the pass.
export type Observer = {
	// `quiet`: a stop Gaffer handles by itself (an outage it retries, a conflict it resolves); not announced.
	// `held`: not announced yet: quiet, or an owner rule may still decide it (ADR 0077); absent is `quiet`.
	task: (
		task: StoreTask,
		core: Task<BoardData>,
		roles: StageRoles,
		quiet: boolean,
		held?: boolean,
	) => void;
	pass: () => Promise<void>;
};

// What the PR self-check needs from the plugin (ADR: PR self-check): its settings, the clock, and the git
// port of a task's project machine (`gh` runs there, as in openPr and checkPr).
export type PrWatch = {
	config: () => Promise<PrWatchConfig>;
	git: (taskId: string) => Git;
	now: () => number;
};

// An outside source the projection pass keeps its tasks in step with (ADR 0071: the Hermes review). It runs
// once per pass after the other watchers; its failure is reported and never stops the pass.
export type Mirror = (engine: Engine) => Promise<void>;

// What the waker needs: the clock (ADR 0053). The wait itself lives in the task's data.
export type Wake = { now: () => number };

// What the queue needs from the plugin (ADR 0059): the global limit, the clock, and the project's health (the
// 60 s cache of ADR 0058; absent skips the check and leaves it to the link guard).
export type Queue = {
	config: () => Promise<QueueConfig>;
	health?: (project: Project) => Promise<Health>;
	now: () => number;
};

// What the machine watcher needs from bb (ADR 0087): whether a machine is connected now (null: unknown), its
// name for the owner, and how long a task may wait for it before it is handed to a person.
export type Machines = {
	online: (hostId: string) => Promise<boolean | null>;
	name: (hostId: string) => Promise<string | null>;
	waitLimitMs: () => Promise<number>;
};

export type Engine = {
	core: EngineCore;
	flow: Flow<BoardData>;
	store: EngineStore;
	versions: Versions;
	publish: (channel: string, payload: unknown) => void;
	onError: (error: unknown) => void;
	observer?: Observer;
	prWatch?: PrWatch;
	wake?: Wake;
	// Absent turns the queue's auto-start off.
	queue?: Queue;
	// The clock of the stage visits (ADR 0061); absent is Date.now.
	now?: () => number;
	// The outage retries of this plugin start, shared by the projection and the task detail; absent: the
	// projection keeps its own.
	outages?: OutageState;
	// Absent mirrors nothing.
	mirror?: Mirror;
	// Absent: machines count as connected under unknown names, and the default wait limit holds.
	machines?: Machines;
};

// What the plugin host gives the engine; moved here from plugin.ts.
export type Host = {
	publish: Engine["publish"];
	warn: (message: string) => void;
	sourcePath: (
		bbProjectId: string,
		signal: AbortSignal,
	) => Promise<string | null>;
	// The host ids of the sources of a bb project; absent turns the machine guard off (ADR 0049).
	sourceHosts?: (bbProjectId: string, signal: AbortSignal) => Promise<string[]>;
	threads: Threads;
	// Aborts when the current service start stops; scripts are fenced by it.
	stopSignal: () => AbortSignal;
	// Gaffer's host entry on other machines (bb.host); absent runs every project here.
	hostCall?: HostCall;
	observer?: Observer;
	// The PR self-check's settings; absent turns the self-check off.
	prWatch?: {
		config: PrWatch["config"];
		now?: PrWatch["now"];
	};
	// The queue's global limit and health lookup; absent turns the queue's auto-start off.
	queue?: {
		config: Queue["config"];
		health?: Queue["health"];
		now?: Queue["now"];
	};
	// The planner's models, catalog and limit; absent means no model is available.
	plans?: Plans;
	// The Hermes sync (ADR 0071); absent mirrors nothing.
	mirror?: Mirror;
	// Reviewers that are down (ADR 0076); absent records and holds nothing.
	reviewers?: ReviewerHealthPort;
	// bb's machines (ADR 0087); absent: see Engine.machines.
	machines?: Machines;
	// One heavy step at a time per machine (ADR 0088); absent runs them at once.
	locks?: MachineLocks;
	// Checks run detached on the machine (ADR 0089); absent runs them as one host call.
	detached?: Detached;
};
