import type { Task as CoreTask } from "gaffer";
import type { Engine } from "../engine/index.js";
import type { BoardData } from "../flow/index.js";
import type { Store, Task } from "../store/index.js";
import type { Threads } from "../threads/index.js";

// Why a task looks stuck, and so how it is nudged (ADR 0086).
export enum StuckKind {
	// The builder thread is there but silent: it gets one message.
	Silent = "silent",
	// The builder thread failed or is gone: its turn is over, handled as bb's `thread.failed` event.
	Ended = "ended",
	// An effect has run for hours: nothing safe to send; a comment now, a park that stops it later.
	Effect = "effect",
	// Nothing runs and no builder thread works in the stage: a comment now, a park later.
	Idle = "idle",
}

// `afterMs`: how long without a sign of life makes a task stuck; `everyMs`: how often the watchdog looks.
export type WatchdogConfig = { afterMs: number; everyMs: number };

export type Watched = { task: Task; core: CoreTask<BoardData> };

// What a stuck task is: its kind, the builder thread, the thread's status and newest event.
export type Sign = {
	kind: StuckKind;
	threadId: string | null;
	status: string | null;
	eventAt: number | null;
};

export type WatchdogDeps = {
	engine: () => Engine | null;
	store: Pick<Store, "getSettings" | "listStageVisits" | "addComment">;
	threads: Pick<Threads, "get" | "waiting" | "lastEventAt" | "send">;
	// The builder thread failed or is gone: the same handler as bb's `thread.failed` event (src/lifecycle).
	ended: (threadId: string) => Promise<unknown>;
	config: () => Promise<WatchdogConfig>;
	now: () => number;
	warn: (message: string) => void;
};
