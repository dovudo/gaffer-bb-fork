import type { Preset } from "../store/index.js";

export type SpawnInput = {
	projectId: string;
	preset: Preset;
	model?: string;
	title: string;
	prompt: string;
	worktreePath: string;
	hostId: string;
	// Plugin metadata seeded on the thread; bb.agents.configure reads it to pick the thread's tools.
	metadata?: Record<string, string | number | boolean>;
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
	// The preset's machine, else bb's primary host, else the first connected one.
	resolveHostId: (machineId: string | null) => Promise<string | undefined>;
};
