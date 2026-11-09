import type {
	CallAnswer,
	CallOptions,
	CreateOptions,
	Flow,
	Task,
} from "gaffer";
import type { Plans } from "../effects/index.js";
import type { BoardData } from "../flow/index.js";
import type { HostCall } from "../remote/index.js";
import type { Threads } from "../threads/index.js";
import type { Versions } from "../versions/index.js";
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

export type Engine = {
	core: EngineCore;
	flow: Flow<BoardData>;
	store: EngineStore;
	versions: Versions;
	publish: (channel: string, payload: unknown) => void;
	onError: (error: unknown) => void;
};

// What the plugin host gives the engine; moved here from plugin.ts.
export type Host = {
	publish: Engine["publish"];
	warn: (message: string) => void;
	sourcePath: (
		bbProjectId: string,
		signal: AbortSignal,
	) => Promise<string | null>;
	threads: Threads;
	// Aborts when the current service start stops; scripts are fenced by it.
	stopSignal: () => AbortSignal;
	// Gaffer's host entry on other machines (bb.host); absent runs every project here.
	hostCall?: HostCall;
	// The planner's models, catalog and limit; absent means no model is available.
	plans?: Plans;
};
