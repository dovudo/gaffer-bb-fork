import { z } from "zod";
import { DOCS_ONLY_PATTERNS, validPattern } from "../review/index.js";

// A stage name; whether it exists is checked by the flow spec.
const stage = z.string().min(1);

export const gotoParams = z.strictObject({ stage });
export const stopThenParams = z.strictObject({ stage });
export const notifyParams = z.strictObject({
	body: z.string().min(1),
	stage: stage.optional(),
});
export const escalateParams = z.strictObject({ reason: z.string().min(1) });
export const askParams = z.strictObject({});
export const answerParams = z.strictObject({ stage });
export const claimParams = z.strictObject({ next: stage });
// A preset name for one stage (ADR 0043); whether it exists is checked when the flow is validated.
const presetName = z.string().min(1);

// `fresh`: every round starts a new thread with a seed prompt (the contract's anchor, the evaluator's
// instructions, read PROGRESS.md first) instead of steering the live one (ADR 0052).
export const buildParams = z.strictObject({
	finished: stage,
	preset: presetName.optional(),
	fresh: z.boolean().optional(),
});
export const verifyParams = z.strictObject({ pass: stage, retry: stage });
export const approveParams = z.strictObject({ merge: stage, reverify: stage });
// `pr` is where a task goes instead of the local merge when the project's delivery is pr (ADR 0042).
export const mergeParams = z.strictObject({
	done: stage,
	reverify: stage,
	pr: stage.optional(),
});
export const reworkParams = z.strictObject({ stage });
export const rebuildParams = z.strictObject({ stage });
export const raiseBudgetParams = z.strictObject({ stage });
export const retryParams = z.strictObject({ stage });
export const investigateParams = z.strictObject({
	preset: presetName.optional(),
});
export const revertParams = z.strictObject({ stage });

// A custom effect (ADR 0033): a script in .gaffer/effects/<script>.mjs or a shell command.
export const customParams = z
	.strictObject({
		script: z
			.string()
			.regex(
				/^[a-z][a-z0-9-]*$/,
				"use a lowercase name of letters, digits and dashes that starts with a letter",
			)
			.optional(),
		command: z
			.string()
			.refine((text) => text.trim() !== "", "must not be blank")
			.refine(
				(text) => !/[^\P{Cc}\t\n]|[\p{Zl}\p{Zp}]/u.test(text),
				"must not contain control or line separator characters (only tab and newline)",
			)
			.refine(
				(text) => !/\p{Cf}/u.test(text),
				"must not contain invisible format characters (bidi or zero-width)",
			)
			.optional(),
		timeoutSeconds: z.number().int().min(1).max(3600).default(600),
		pass: stage,
		fail: stage.optional(),
	})
	.refine(
		(params) =>
			(params.script === undefined) !== (params.command === undefined),
		"set exactly one of script or command",
	);

// The built-in cross-model review (aiReview): a reviewer thread judges the task's diff.
// `onUnavailable: "human"` parks the task when the review could not run; "pass" goes on with a comment.
const reasoningLevel = z.enum([
	"none",
	"low",
	"medium",
	"high",
	"xhigh",
	"ultracode",
	"max",
	"ultra",
]);
const permissionMode = z.enum(["accept-edits", "auto", "full"]);

// One candidate reviewer; reasoning and permission fall back to the block's.
const reviewer = z.strictObject({
	provider: z.string().min(1),
	model: z.string().min(1),
	reasoning: reasoningLevel.optional(),
	permission: permissionMode.optional(),
});

// The ordered reviewers (ADR 0043): the first one that is available runs the review, so a project without
// Codex falls back to Claude in a fresh thread. Without `reviewers`, `provider`/`model` name the primary
// (the old params) and the default fallback follows; `fallback: false` keeps only the first reviewer.
export const aiReviewParams = z.strictObject({
	pass: stage,
	fail: stage,
	provider: z.string().min(1).optional(),
	model: z.string().min(1).optional(),
	reviewers: z.array(reviewer).min(1).max(5).optional(),
	fallback: z.boolean().default(true),
	reasoning: reasoningLevel.default("high"),
	permission: permissionMode.default("auto"),
	maxRounds: z.number().int().min(1).max(10).default(2),
	waitSeconds: z.number().int().min(10).max(3600).default(1500),
	approvalGraceSeconds: z.number().int().min(0).max(3600).default(180),
	skipDocsOnly: z.boolean().default(true),
	docsOnlyPatterns: z
		.array(
			z
				.string()
				.min(1)
				.refine(validPattern, "must be a valid regular expression"),
		)
		.default([...DOCS_ONLY_PATTERNS]),
	onUnavailable: z.enum(["human", "pass"]).default("human"),
	author: z.string().min(1).max(80).default("Sol · AI review"),
});

// A plain per-task directory instead of a git worktree (operations without a repository).
export const workdirParams = z.strictObject({ next: stage });

// Push the branch and open (or reuse) the task's pull request, then wait in `open` (ADR 0042).
export const openPrParams = z.strictObject({
	open: stage,
	reviewAuthor: z.string().min(1).max(80).default("Sol · AI review"),
});

// Look at the task's pull request: merged goes to `done`, closed unmerged to needs_human, open stays.
export const checkPrParams = z.strictObject({ done: stage });

// Decides after the AI review whether a person approves (`manual`) or the task is delivered at once (`auto`).
// `evaluated` (ADR 0056): the flow runs the evaluator before this gate, so for a task with a contract an auto-approval
// also needs the evaluator's last verdict `done`; a flow without an evaluator keeps its behavior.
export const approvalGateParams = z.strictObject({
	manual: stage,
	auto: stage,
	evaluated: z.boolean().default(false),
});
// The planner: a read-only thread decomposes the goal; `review` is the stage where a person checks the plan.
export const planParams = z.strictObject({ review: stage });

// Creates the plan's tasks under the epic. `start` also marks them to start by themselves once their
// dependencies are done.
export const approvePlanParams = z.strictObject({
	next: stage,
	start: z.boolean().default(false),
});

// Sends the plan back to the planner with the person's comment.
export const rewritePlanParams = z.strictObject({ stage });

// The wait is over (ADR 0053): where the task goes for a new builder round; the effect clears the wait.
export const wakeParams = z.strictObject({ stage });

// The evaluator (ADR 0052): a thread on another model checks the task against its contract and decides.
// `done` is where a finished task goes, `human` where it goes when a person must act (a gate or an owner
// criterion), `rework` back to the builder, `wait` to the waiting stage (a flow without one sends a wait verdict to
// a person). `plain` is where a task without a contract goes; without it that is `done`, the old behavior.
// `auto` (ADR 0056) is where a task the evaluator passed with no gate goes when it completes without a person
// (`autoComplete`, taken from the project's `humanCheck` when the flow does not fix it); then `done` is where it goes
// when a person checks first. Without `auto` a clean `done` goes to `done` in either mode, as before.
export const evaluateParams = z.strictObject({
	done: stage,
	rework: stage,
	wait: stage.optional(),
	human: stage,
	plain: stage.optional(),
	auto: stage.optional(),
	autoComplete: z.boolean().optional(),
	reviewers: z.array(reviewer).min(1).max(5).optional(),
	fallback: z.boolean().default(true),
	reasoning: reasoningLevel.default("high"),
	permission: permissionMode.default("auto"),
	maxRounds: z.number().int().min(1).max(20).default(6),
	waitSeconds: z.number().int().min(10).max(7200).default(1800),
	approvalGraceSeconds: z.number().int().min(0).max(3600).default(180),
	author: z.string().min(1).max(80).default("Evaluator"),
});
