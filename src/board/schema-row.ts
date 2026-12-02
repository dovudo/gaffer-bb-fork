import { z } from "zod";
import { HealthState } from "../project-health/state.js";
import { Priority, Stage } from "../store/index.js";
import { Column } from "./columns.js";
import { goalBranchView } from "./goal-rows.js";
import { goalSpendView } from "./goal-spend.js";
import { prView } from "./pr.js";
import { queueView } from "./queue-view.js";
import { cycleBrief } from "./schema-cycle.js";
import { ledgerSummary } from "./schema-ledger.js";
import { returnNotice, reviewView } from "./schema-review-lane.js";
import { rowStageFields } from "./schema-stage.js";
import { linearLink } from "./schema-sync.js";
import { waitingView } from "./waiting-view.js";

// Split by responsibility; re-exported so importers stay unchanged.
export * from "./schema-activity.js";
export * from "./schema-ledger.js";

export const column = z.enum(Column);
const version = z.number().int().min(1);

export const tracker = z.object({
	id: z.string(),
	prefix: z.string(),
	projectId: z.string(),
	projectName: z.string(),
	// Whether the project's settings were saved; absent on the virtual "all" tracker.
	configured: z.boolean().optional(),
	// Where the project runs (settings.machineId): id null is this machine; absent on "all".
	machine: z.object({ id: z.string().nullable(), name: z.string() }).optional(),
	// How the project stands with bb (ADR 0058); absent on "all" and while the lookup is not wired.
	health: z
		.object({ state: z.enum(HealthState), detail: z.string().nullable() })
		.optional(),
	// Archived projects appear only when `projects` is asked with includeArchived.
	archived: z.boolean().optional(),
	// The index of the project's colour: its place among all projects, archived ones too, so archiving
	// another project never recolours it.
	colorIndex: z.number().int().optional(),
	// What the project's flow can do: `planning` (goals go to the planner) and `git` (branches and worktrees).
	capabilities: z
		.object({ planning: z.boolean(), git: z.boolean() })
		.optional(),
	// Every task of the project, closed ones too (a project is deletable only at 0).
	taskCount: z.number().int().optional(),
});

// The effect that threw and what it said, while a person has to act on it (src/engine/failed.ts).
export const effectError = z
	.object({ effect: z.string(), message: z.string() })
	.nullable();

export const taskRow = z.object({
	id: z.string(),
	tracker: z.string(),
	key: z.string(),
	number: z.number(),
	title: z.string(),
	description: z.string(),
	status: z.enum(Stage),
	priority: z.enum(Priority),
	labels: z.array(z.string()),
	version,
	blockedBy: z.array(z.string()),
	createdAt: z.number(),
	updatedAt: z.number(),
});

export const boardRow = taskRow.extend({
	column,
	...rowStageFields.shape,
	ledger: ledgerSummary.nullable(),
	pr: prView.optional(),
	// A goal with its own branch (ADR 0075); absent for every other task and from an older server.
	goalBranch: goalBranchView.optional(),
	// A goal's tokens (ADR 0076).
	goalSpend: goalSpendView.optional(),
	// Set while the task waits for a time (ADR 0053); absent from an older server.
	waiting: waitingView.optional(),
	// Since when the task waits where it is: its pending proposal's time, else when it entered its stage; null
	// without a record, absent from an older server.
	waitingSince: z.number().nullable().optional(),
	// Where the task waits in the queue of To start and why; null when it is not queued (ADR 0059).
	queue: queueView.optional(),
	// Why the task waits in its stage for a machine (ADR 0087); null when it does not, absent from an older server.
	machineLine: z.string().nullable().optional(),
	// A triage proposal waits for the owner on this task: the card belongs to Needs you in whatever stage it is (ADR 0063).
	proposal: z
		.object({ id: z.string(), summary: z.string() })
		.nullable()
		.optional(),
	stopping: z.boolean(),
	// Questions to the owner that wait for an answer (ADR 0057); absent from an older server.
	openQuestions: z.number().int().min(0).optional(),
	// The open owner question the card names in the Needs you lane: blocking first, then the oldest; absent when none.
	ownerQuestion: z
		.object({ text: z.string(), blocking: z.boolean() })
		.optional(),
	// The question of the owner brief of the current stop (ADR 0069); absent without a ready one.
	briefQuestion: z.string().optional(),
	// Why the engine parked the task (needs_human); absent elsewhere.
	stopReason: z.string().optional(),
	// A mirrored Hermes card (ADR 0071): the line its card shows in Needs you; absent for every other task.
	hermes: z.object({ line: z.string() }).optional(),
	// The Linear issue the task carries (ADR 0073); absent for every other task.
	linear: linearLink.optional(),
	// Tokens the task's Gaffer-launched threads used, and the limit that applies; null before any report.
	tokens: z.number().nullable().optional(),
	tokenLimit: z.number().nullable().optional(),
	// Absent from an older server.
	effectError: effectError.optional(),
	// A finished result that waits for the owner's verdict (ADR 0082): absent outside a Review stage.
	review: reviewView.optional(),
	// The check before Review sent the task back (ADR 0083); absent without a notice to show.
	reviewReturn: returnNotice.optional(),
	// The evaluator loop in short, for the list chip (ADR 0054); absent when the task has none.
	cycle: cycleBrief.optional(),
	epic: z.string().optional(),
	progress: z.object({ done: z.number(), total: z.number() }).optional(),
	blockedOn: z.array(z.string()).optional(),
});

export const versionField = version;
export type TaskRow = z.infer<typeof taskRow>;
export type BoardRow = z.infer<typeof boardRow>;
