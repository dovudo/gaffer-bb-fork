import type { Preset } from "../store/index.js";

export type SpawnInput = {
	projectId: string;
	preset: Preset;
	model?: string;
	title: string;
	prompt: string;
	worktreePath: string;
	hostId: string;
	// Plugin metadata of the thread (bb.agents.configure reads it); absent for none.
	metadata?: Record<string, string>;
};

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
	get: (threadId: string) => Promise<ThreadInfo>;
	output: (threadId: string) => Promise<string | null>;
	// How many interactions (approvals, questions) wait for an answer.
	pending: (threadId: string) => Promise<number>;
	// The first interaction that still waits for an answer, with its text when readable; null when none.
	waiting: (threadId: string) => Promise<{ text: string | null } | null>;
	// The preset's machine, else bb's primary host, else the first connected one.
	resolveHostId: (machineId: string | null) => Promise<string | undefined>;
};
