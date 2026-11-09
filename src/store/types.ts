import type { z } from "zod";
import type {
	commentRow,
	coreTaskRow,
	presetRow,
	projectRow,
	taskRow,
	taskThreadRow,
} from "./schemas.js";
import type {
	flowMigrationRow,
	flowVersionRow,
	taskPinRow,
} from "./version-rows.js";

export enum Priority {
	Urgent = "urgent",
	High = "high",
	Medium = "medium",
	Low = "low",
	None = "none",
}

export enum Stage {
	Backlog = "backlog",
	Todo = "todo",
	Claiming = "claiming",
	Building = "building",
	Verifying = "verifying",
	Review = "review",
	Merging = "merging",
	Done = "done",
	NeedsHuman = "needs_human",
	Canceled = "canceled",
}

export enum CommentKind {
	User = "user",
	Agent = "agent",
	System = "system",
}

export enum LiveStatus {
	Starting = "starting",
	Working = "working",
	Idle = "idle",
	Completed = "completed",
	Failed = "failed",
}

export type Project = z.infer<typeof projectRow>;
export type Task = z.infer<typeof taskRow>;
export type Comment = z.infer<typeof commentRow>;
export type Preset = z.infer<typeof presetRow>;
export type TaskThread = z.infer<typeof taskThreadRow>;
export type CoreTask = z.infer<typeof coreTaskRow>;
export type FlowVersion = z.infer<typeof flowVersionRow>;
export type TaskPin = z.infer<typeof taskPinRow>;
export type FlowMigration = z.infer<typeof flowMigrationRow>;

// The preset name of a thread that is attached to a task only as a reference (an imported old session).
// It is never the task's builder: Gaffer must not track its live status or stop it with the task.
export const REFERENCE_PRESET = "imported";
