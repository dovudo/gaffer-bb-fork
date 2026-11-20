import type { HealthState } from "../project-health/state.js";
import type { Priority } from "../store/types.js";

// What the queue knows about a task that waits in its flow's queue stage.
export type Entry = {
	taskId: string;
	key: string;
	number: number;
	projectId: string;
	prefix: string;
	priority: Priority;
	// When the task entered the queue, in ms.
	since: number;
	blockedBy: string[];
	// The goal it belongs to, the areas it will change (null: unknown) and the key of a running task of the
	// goal that changes the same areas (ADR 0078).
	goalId: string | null;
	touches: string[] | null;
	sameFiles: string | null;
	// A person stopped the task: it stays until Start or another move.
	held: boolean;
	// Its goal used up the goal token budget (ADR 0076).
	goalOver: boolean;
	// The engine gave up starting it after repeated errors: the message.
	failed: string | null;
	archived: boolean;
	configured: boolean;
	health: HealthState | undefined;
	maxRunning: number;
};

// The queue's answer for one entry: its place, why it waits (or starts), and whether the engine starts it now.
export type Verdict = {
	position: number | null;
	reason: string;
	start: boolean;
};

// Running tasks by project and in total.
export type Load = { byProject: ReadonlyMap<string, number>; maxTotal: number };
