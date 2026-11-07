import type { Engine } from "../engine/index.js";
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
};

export type CliBase = Pick<CliDeps, "store" | "engine" | "threads">;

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
