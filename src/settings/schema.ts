import { isAbsolute } from "node:path";
import { z } from "zod";
import {
	AutoApprove,
	Delivery,
	GoalDelivery,
	MergeMethod,
} from "./delivery.js";

// How much a builder agent may ask a person (ADR 0045): strict hands it the autonomy rules, off leaves it as before.
export enum Autonomy {
	Strict = "strict",
	Off = "off",
}

// When a finished task waits for a person (ADR 0056): `always` is every task, `gated` only one with a gate.
export { HumanCheck } from "./human-check.js";

import { HumanCheck } from "./human-check.js";
import { ThreadsMode } from "./threads-mode.js";

export { ThreadsMode } from "./threads-mode.js";

import { WatchdogMode } from "./watchdog-mode.js";

export { WatchdogMode } from "./watchdog-mode.js";

// The longest project runbook, in characters; the prompts cut at it too.
export const RUNBOOK_LIMIT = 8000;

const text = z.string().min(1);
const absolutePath = text.refine(isAbsolute, "must be an absolute path");
const attempts = z.number().int().min(1).max(20);

export const verifyCommand = z.strictObject({ name: text, run: text });

const verifyList = z
	.array(verifyCommand)
	.refine(
		(commands) =>
			new Set(commands.map((command) => command.name)).size === commands.length,
		"verify names must be unique",
	);

// No refinement on the object itself, so `.partial()` stays allowed.
export const settingsSchema = z.strictObject({
	base: text,
	verify: verifyList,
	install: text.nullable(),
	maxAttempts: attempts,
	pushAttempts: attempts,
	worktreeRoot: absolutePath,
	repoPath: absolutePath.nullable(),
	// The bb host the project's repository, worktrees, checks and agents live on; null is this machine.
	machineId: text
		.regex(/^[A-Za-z0-9_-]+$/, "must be a bb host id such as host_abc123")
		.nullable(),
	presetName: text.nullable(),
	investigateModel: text,
	// How an approved task is delivered: merged into the base locally, or pushed and opened as a pull request (ADR 0042).
	delivery: z.enum(Delivery),
	// The git remote the pull-request branch is pushed to.
	remote: z
		.string()
		.regex(/^[A-Za-z0-9._-]+$/, "must be a git remote name such as origin"),
	// `when-green` sends a task whose checks and AI review passed straight to delivery; only with delivery pr.
	autoApprove: z.enum(AutoApprove),
	// `pr`: a goal's branch is pushed and has one draft pull request into the base (ADR 0075); `local` pushes nothing.
	goalDelivery: z.enum(GoalDelivery),
	// The method of «Слить сейчас» on a goal's pull request.
	prMergeMethod: z.enum(MergeMethod),
	// Tokens one task may use across its Gaffer-launched threads (builder, reviewer, investigate); null is off.
	tokenBudget: z.number().int().min(1).nullable(),
	// Tokens all tasks of one goal may use; over it the goal's tasks that have not started wait and the owner is
	// asked (ADR 0076). Null: no goal budget.
	goalTokenBudget: z.number().int().min(1).nullable(),
	// Tokens one builder round may use when the task has no budget to take a third of (ADR 0052).
	roundTokenLimit: z.number().int().min(1),
	// The longest one wait of the evaluator loop may last, in hours; a longer wait is cut to it (ADR 0053). The
	// evaluator's tool never asks for more than 24.
	maxWaitHours: z.number().int().min(1).max(24),
	// Tasks of the project that may run at once before the queue stops starting more; 0 keeps the queue manual (ADR 0059).
	maxRunning: z.number().int().min(0).max(20),
	autonomy: z.enum(Autonomy),
	// `gated`: a task the evaluator passed with no gate finishes without a person (ADR 0056).
	humanCheck: z.enum(HumanCheck),
	// `tidy` hides service threads and archives a closed task's threads; `keep` leaves them all visible (ADR 0072).
	threads: z.enum(ThreadsMode),
	// `on` nudges a running task that hangs, then parks it for a person; `off` watches nothing (ADR 0086).
	watchdog: z.enum(WatchdogMode),
	// How to run and verify the project (ADR 0055): builders, evaluators and the interviewer read it; null is none.
	runbook: z.string().min(1).max(RUNBOOK_LIMIT).nullable(),
});

// Fails the combination that would merge locally with no person in the loop; the path names the
// field to change so the CLI hint points at `--auto-approve`.
export const checkedSettingsSchema = settingsSchema.superRefine(
	(settings, context) => {
		if (
			settings.autoApprove === AutoApprove.WhenGreen &&
			settings.delivery !== Delivery.Pr
		) {
			context.addIssue({
				code: "custom",
				path: ["autoApprove"],
				message:
					"when-green needs delivery pr: a local merge without a person is not allowed (use --delivery pr, or --auto-approve off)",
			});
		}
	},
);

// The fields a user sets; `null` clears a nullable field.
export const settingsPatch = settingsSchema.partial().strict();
