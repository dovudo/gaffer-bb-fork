import type { Preset } from "../store/index.js";

export type SpawnInput = {
	projectId: string;
	preset: Preset;
	model?: string;
	title: string;
	prompt: string;
	worktreePath: string;
	hostId: string;
	// Plugin metadata seeded on the thread; bb.agents.configure reads it to pick the thread's rules and tools.
	metadata?: Record<string, string | number | boolean>;
	// A service thread (AI review, evaluator, briefer, planner, investigator) starts hidden from bb's sidebar; it
	// still opens from a link (ADR 0072).
	hidden?: boolean;
};

// What bb says a provider can run right now (bb provider models <provider>).
export type ProviderModels = {
	// The provider is listed and available.
	available: boolean;
	// bb could not load the models (auth_required, missing_executable, ...).
	loadError: string | null;
	models: string[];
};

// `deleted`: the thread is deleted or archived in bb; either way it takes no more messages.
export type ThreadInfo = { status: string; deleted: boolean };

// The bb thread statuses the flow-draft mapping reads (ADR 0027); src/effects/build.ts keeps its literals.
export enum ThreadStatus {
	Idle = "idle",
	Error = "error",
}

// The bb thread boundary: agents run as bb threads inside a task's worktree.
export type Threads = {
	spawn: (input: SpawnInput) => Promise<string>;
	send: (threadId: string, text: string) => Promise<void>;
	stop: (threadId: string) => Promise<void>;
	// Archives the thread in bb: it leaves the sidebar and takes no more messages.
	archive: (threadId: string) => Promise<void>;
	// Brings an archived thread back to the sidebar and lets it take messages again.
	unarchive: (threadId: string) => Promise<void>;
	get: (threadId: string) => Promise<ThreadInfo>;
	output: (threadId: string) => Promise<string | null>;
	// How many interactions (approvals, questions) wait for an answer.
	pending: (threadId: string) => Promise<number>;
	// The first interaction that still waits for an answer, with its text when readable; null when none.
	waiting: (threadId: string) => Promise<{ text: string | null } | null>;
	// The preset's machine, else bb's primary host, else the first connected one.
	// The provider's models as bb offers them now; throws when bb cannot say.
	catalog: (provider: string) => Promise<ProviderModels>;
	// The thread's running token total as bb reports it, or null when it reports none (yet).
	tokens: (threadId: string) => Promise<number | null>;
	// When the thread's newest event was written (epoch ms), or null when it has none; the watchdog's sign of life
	// (ADR 0086). bb's own `updatedAt` moves only on status and metadata changes, not while a turn streams.
	lastEventAt: (threadId: string) => Promise<number | null>;
	resolveHostId: (machineId: string | null) => Promise<string | undefined>;
};
