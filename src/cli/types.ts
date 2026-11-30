import type { Engine } from "../engine/index.js";
import type { EngineHealthView } from "../engine-health/index.js";
import type { FocusSource } from "../focus/index.js";
import type { ProjectHealth } from "../project-health/index.js";
import type { Store } from "../store/index.js";
import type { Threads } from "../threads/index.js";

export type CliDeps = {
	store: Store;
	engine: () => Engine | null;
	threads: Threads;
	// Reads a text file on the machine of the invoking thread.
	readFile: (path: string, threadId: string | undefined) => Promise<string>;
	// Tells open boards that tasks changed.
	changed: () => void;
	engineStatus: () => { ready: boolean; message: string | null };
	// Gaffer's host entry on other machines; absent when the plugin runs without one.
	machine?: MachinePort;
	// Project health for `project list`; absent leaves the column empty (ADR 0058).
	health?: ProjectHealth;
	// The engine's and the project machines' health for `status` (ADR 0076); absent prints no health line.
	engineHealth?: () => Promise<EngineHealthView>;
	// What the Focus view reads and writes, over the board's handlers (ADR 0094); absent refuses queue, decide, steer.
	focus?: FocusSource;
};

export type PingInfo = {
	platform: string;
	node: string;
	execPath: string;
	home: string;
};

export type MachineCheck = {
	ping: PingInfo | null;
	error: string | null;
	repoPath: string | null;
	repoExists: boolean;
	worktreeRootExists: boolean;
};

export type MachinePort = {
	check: (
		hostId: string,
		paths: { repoPath: string | null; worktreeRoot: string },
	) => Promise<MachineCheck>;
	sourcePath: (
		bbProjectId: string,
		signal: AbortSignal,
	) => Promise<string | null>;
	// The host ids of the sources of a bb project; throws when bb cannot read it (ADR 0049).
	sourceHosts: (bbProjectId: string, signal: AbortSignal) => Promise<string[]>;
};

export type CliBase = Pick<
	CliDeps,
	| "store"
	| "engine"
	| "threads"
	| "machine"
	| "health"
	| "engineHealth"
	| "focus"
>;

// What a positional names, for knownName's message (ADR 0037).
export enum NameKind {
	Stage = "stage",
	Effect = "effect",
}

// The stage ids and runnable effect names a task's readable stored pin defines (pinnedNames).
export type PinnedNames = { stages: string[]; effects: string[] };

// `action`'s optional change request and the invoking thread, for actionPrepare.
export type ActionComment = {
	comment: string | undefined;
	threadId: string | undefined;
};
