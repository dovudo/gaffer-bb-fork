import { z } from "zod";
import { goalBranchView } from "./goal-rows.js";
import { goalSpendView } from "./goal-spend.js";
import { prView } from "./pr.js";
import { queueView } from "./queue-view.js";
import { briefView, ruleUseView } from "./schema-brief.js";
import { cycleView } from "./schema-cycle.js";
import { reviewPacket, reviewRecord } from "./schema-review.js";
import { column, effectError, ledgerSummary, taskRow } from "./schema-row.js";
import { detailStageFields } from "./schema-stage.js";
import { linearLink } from "./schema-sync.js";
import { waitingView } from "./waiting-view.js";

const actor = z.enum(["human", "gaffer", "agent", "imported"]);

const ledgerRow = ledgerSummary.extend({
	taskKey: z.string(),
	type: z.string(),
	step: z.enum(["plan", "build"]),
	hostId: z.string().nullable(),
	worktree: z.string().nullable(),
	runStartedAt: z.number().nullable(),
	plan: z.unknown(),
	feedback: z.string().nullable(),
	reviewedSha: z.string().nullable(),
	reviewAt: z.string().nullable(),
	boardApprovedSha: z.string().nullable(),
	conflictStop: z.number().nullable().optional(),
	conflictFiles: z.array(z.string()).nullable().optional(),
	revertRange: z.string().nullable().optional(),
	createdAt: z.number(),
	updatedAt: z.number(),
});

const tokenUsage = z.object({
	total: z.number(),
	limit: z.number().nullable(),
	// The budget stopped the task: a person can continue with a higher limit.
	stoppedByBudget: z.boolean(),
	threads: z.array(
		z.object({
			threadId: z.string(),
			title: z.string(),
			preset: z.string(),
			tokens: z.number().nullable(),
		}),
	),
});

const childEdges = z.object({
	nodes: z.array(
		z.object({
			key: z.string(),
			status: z.string(),
			deps: z.array(z.string()),
			layer: z.number(),
		}),
	),
	edges: z.array(z.object({ key: z.string(), dep: z.string() })),
	layers: z.array(z.array(z.string())),
});

export const taskDetail = z.object({
	task: taskRow,
	column,
	...detailStageFields.shape,
	comments: z.array(
		z.object({
			id: z.string(),
			actor,
			authorName: z.string(),
			threadId: z.string().nullable(),
			body: z.string(),
			createdAt: z.number(),
		}),
	),
	ledger: ledgerRow.nullable(),
	pr: prView.optional(),
	// A goal with its own branch (ADR 0075): the branch field and the merge decision of its panel read it.
	goalBranch: goalBranchView.optional(),
	// A goal's tokens (ADR 0076).
	goalSpend: goalSpendView.optional(),
	review: reviewRecord.nullable(),
	history: z.array(
		z.object({
			at: z.number(),
			event: z.string(),
			detail: z.string().nullable(),
		}),
	),
	deps: z.array(
		z.object({
			key: z.string(),
			title: z.string(),
			column,
			source: z.enum(["depends-on", "explicit"]),
		}),
	),
	// An effect threw: its name and message, shown in red; absent from an older server.
	effectError: effectError.optional(),
	adoptable: z.boolean(),
	reviewPacket: reviewPacket.nullable(),
	tracker: z.object({ prefix: z.string(), projectName: z.string() }).nullable(),
	events: z.array(
		z.object({
			at: z.number(),
			actor,
			kind: z.string(),
			payload: z.unknown(),
		}),
	),
	attachments: z.array(
		z.object({
			id: z.string(),
			kind: z.string(),
			ref: z.string(),
			title: z.string().nullable(),
			createdAt: z.number(),
		}),
	),
	thread: z
		.object({
			id: z.string(),
			title: z.string().nullable(),
			startedAt: z.number().nullable(),
		})
		.nullable(),
	stopping: z.boolean(),
	// A mirrored Hermes card (ADR 0071): only its card moves the task, so `actions` is empty; absent otherwise.
	hermes: z.boolean().optional(),
	// The Linear issue the task carries (ADR 0073); absent for every other task.
	linear: linearLink.optional(),
	// Set while the task waits for a time (ADR 0053); absent from an older server.
	waiting: waitingView.optional(),
	// Gaffer's next retry by itself of an outage stop (at null: retries used up); null when the task is not
	// parked on an outage, absent from an older server.
	outageRetry: z
		.object({ at: z.number().nullable(), attempt: z.number(), of: z.number() })
		.nullable()
		.optional(),
	// Where the task waits in the queue of To start and why; null when it is not queued (ADR 0059).
	queue: queueView.optional(),
	// Why the task waits in its stage for a machine (ADR 0087); absent from an older server.
	machineLine: z.string().nullable().optional(),
	// The task's own model (ADR 0090), as «preset (provider · model)»; null on the project's preset, absent from an
	// older server.
	taskModel: z.string().nullable().optional(),
	// Token use by thread (ADR 0044); absent from an older server.
	tokenUsage: tokenUsage.optional(),
	// The owner brief of the current stop (ADR 0069); null without one, absent from an older server.
	brief: briefView.nullable().optional(),
	// The task's newest decision Gaffer took by an owner rule (ADR 0077); null without one, absent from an older
	// server.
	ruleUse: ruleUseView.nullable().optional(),
	// The evaluator loop (ADR 0054); absent for a task without a contract or a flow without an evaluate stage.
	cycle: cycleView.nullable().optional(),
	children: z.array(
		z.object({ key: z.string(), title: z.string(), status: z.string() }),
	),
	childEdges: childEdges.nullable(),
	revert: z.object({
		state: z.enum([
			"unavailable",
			"available",
			"pending",
			"parked",
			"reverted",
		]),
		range: z.object({ base: z.string(), tip: z.string() }).nullable(),
		reason: z.string().nullable(),
		sha: z.string().nullable(),
	}),
});

const conflict = z.object({
	key: z.string(),
	expected: z.number(),
	message: z.string(),
});

export const writeResult = z.discriminatedUnion("ok", [
	z.object({ ok: z.literal(true), detail: taskDetail }),
	z.object({ ok: z.literal(false), conflict, detail: taskDetail }),
]);

export const deleteResult = z.discriminatedUnion("ok", [
	z.object({ ok: z.literal(true), deleted: z.string() }),
	z.object({ ok: z.literal(false), conflict, detail: taskDetail }),
]);

export const detailPaused = taskDetail.extend({
	paused: z.boolean().optional(),
});
export type TaskDetail = z.infer<typeof taskDetail>;
export type WriteResult = z.infer<typeof writeResult>;
export type DeleteResult = z.infer<typeof deleteResult>;
