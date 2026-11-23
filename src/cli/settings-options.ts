import type {
	PluginCliBooleanOption,
	PluginCliConstraint,
	PluginCliEnumOption,
	PluginCliIntegerOption,
	PluginCliStringOption,
} from "@get-bb/plugin-sdk";
import {
	AutoApprove,
	Delivery,
	GoalDelivery,
	HumanCheck,
	MergeMethod,
	ThreadsMode,
	WatchdogMode,
} from "../settings/index.js";

const text = (placeholder: string, description: string) =>
	({
		type: "string",
		placeholder,
		description,
	}) satisfies PluginCliStringOption;

const flag = (description: string) =>
	({ type: "boolean", description }) satisfies PluginCliBooleanOption;

const attempts = (description: string) =>
	({
		type: "integer",
		min: 1,
		max: 20,
		description,
	}) satisfies PluginCliIntegerOption;

// One option per settings field; settingFlags in src/settings names them in hints.
export const settingsFields = {
	base: text("branch", "Branch tasks start from and merge into"),
	verify: {
		...text("name=run", "Verify command; given values replace the whole list"),
		repeatable: true,
	} satisfies PluginCliStringOption,
	"clear-verify": flag("Run no verify commands"),
	install: text("command", "Command run in a new worktree before the agent"),
	"clear-install": flag("Run no install command"),
	"max-attempts": attempts("Verify failures before the task needs a human"),
	"push-attempts": attempts("Merge tries while the base branch keeps moving"),
	"worktree-root": text("path", "Absolute directory for task worktrees"),
	"repo-path": text(
		"path",
		"Repository used when the linked bb project has no source path; does not replace the link",
	),
	"clear-repo-path": flag("Use only the linked bb project's path"),
	machine: text(
		"host-id",
		"bb host the repository, worktrees, checks and agents run on (bb machine list)",
	),
	"clear-machine": flag("Run the project on this machine"),
	force: flag(
		"Set --machine even when the linked bb project has no source on that machine",
	),
	preset: text("name", "Preset of the build agent"),
	"clear-preset": flag("Unset the preset"),
	"investigate-model": text("id", "Model of the investigate thread"),
	delivery: {
		type: "enum",
		values: Object.values(Delivery),
		description:
			"How an approved task is delivered: merge it locally (default) or push it and open a pull request",
	} satisfies PluginCliEnumOption,
	remote: text(
		"name",
		"Git remote the pull-request branch is pushed to (default origin)",
	),
	"auto-approve": {
		type: "enum",
		values: Object.values(AutoApprove),
		description:
			"when-green: skip the manual approval when checks are green and the AI review passed; only with --delivery pr",
	} satisfies PluginCliEnumOption,
	"goal-delivery": {
		type: "enum",
		values: Object.values(GoalDelivery),
		description:
			"local (default): a goal's branch stays on the project's machine; pr: push the goal's branch and keep one draft pull request per goal into the base",
	} satisfies PluginCliEnumOption,
	"pr-merge-method": {
		type: "enum",
		values: Object.values(MergeMethod),
		description:
			"How «Слить сейчас» merges a goal's pull request on GitHub: merge (default), squash or rebase",
	} satisfies PluginCliEnumOption,
	"token-budget": {
		type: "integer",
		min: 1,
		max: 1_000_000_000,
		description:
			"Tokens one task may use across its threads; over it the task goes to needs_human",
	} satisfies PluginCliIntegerOption,
	"clear-token-budget": flag("Set no token budget"),
	"goal-token-budget": {
		type: "integer",
		min: 1,
		max: 10_000_000_000,
		description:
			"Tokens all tasks of one goal may use; over it the goal's tasks that have not started wait for the owner",
	} satisfies PluginCliIntegerOption,
	"clear-goal-token-budget": flag("Set no goal token budget"),
	"round-token-limit": {
		type: "integer",
		min: 1,
		max: 1_000_000_000,
		description:
			"Tokens one builder round may use when the task has no token budget (with a budget a round gets a third of it); over it the round stops and is still evaluated",
	} satisfies PluginCliIntegerOption,
	runbook: text(
		"text",
		"How to run and verify the project: commands, logs, what must not be touched (up to 8000 characters); builders, evaluators and the interviewer read it",
	),
	"runbook-file": text(
		"path",
		"Read the runbook from this file on the invoking machine",
	),
	"clear-runbook": flag("Remove the runbook"),
	"max-running": {
		type: "integer",
		min: 0,
		max: 20,
		description:
			"Tasks of this project that run at once; tasks in To start begin by themselves while fewer run (default 2); 0 keeps the queue manual",
	} satisfies PluginCliIntegerOption,
	"max-wait-hours": {
		type: "integer",
		min: 1,
		max: 24,
		description:
			"The longest one wait of the evaluator loop may last, in hours (default 24); a longer wait is cut to it",
	} satisfies PluginCliIntegerOption,
	"human-check": {
		type: "enum",
		values: Object.values(HumanCheck),
		description:
			"gated: a person checks only when the evaluator found a gate; always: every finished task waits for you (default)",
	} satisfies PluginCliEnumOption,
	threads: {
		type: "enum",
		values: Object.values(ThreadsMode),
		description:
			"tidy (default): AI review, evaluator, briefer, planner, investigator and triage threads start hidden in bb, and a done or canceled task's threads are archived 10 minutes later (reopening the task unarchives its builder thread); keep: every thread stays visible, as before",
	} satisfies PluginCliEnumOption,
	watchdog: {
		type: "enum",
		values: Object.values(WatchdogMode),
		description:
			"on (default): a running task with no sign of life for hours gets one nudge, then waits for you if still stuck; off: never watched",
	} satisfies PluginCliEnumOption,
	autonomy: {
		type: "enum",
		values: ["strict", "off"],
		description:
			"strict: builder agents decide on their own and escalate only blockers; off: no autonomy rules",
	} satisfies PluginCliEnumOption,
};

export const settingsConstraints: PluginCliConstraint[] = [
	{ kind: "at-most-one", options: ["verify", "clear-verify"] },
	{ kind: "at-most-one", options: ["install", "clear-install"] },
	{ kind: "at-most-one", options: ["repo-path", "clear-repo-path"] },
	{ kind: "at-most-one", options: ["preset", "clear-preset"] },
	{ kind: "at-most-one", options: ["machine", "clear-machine"] },
	{ kind: "at-most-one", options: ["token-budget", "clear-token-budget"] },
	{
		kind: "at-most-one",
		options: ["goal-token-budget", "clear-goal-token-budget"],
	},
	{
		kind: "at-most-one",
		options: ["runbook", "runbook-file", "clear-runbook"],
	},
	{ kind: "at-least-one", options: ["reset", ...Object.keys(settingsFields)] },
];
