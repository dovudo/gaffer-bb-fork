import type { SettingsIssue } from "../../src/board/ui.js";
import type { SettingsDraft } from "../../src/ui/index.js";

type InputField = Exclude<
	keyof SettingsDraft,
	"verify" | "presetName" | "runbook" | "humanCheck"
>;

// The plain text inputs, in form order.
export const INPUT_FIELDS: readonly { field: InputField; label: string }[] = [
	{ field: "base", label: "Base branch" },
	{ field: "install", label: "Install command (empty: none)" },
	{ field: "maxAttempts", label: "Build attempts" },
	{ field: "pushAttempts", label: "Push attempts" },
	{ field: "worktreeRoot", label: "Worktree root" },
	{
		field: "repoPath",
		label: "Repository path (when the bb project has no source path)",
	},
	{
		field: "machineId",
		label: "Machine: bb host id (empty: this machine)",
	},
	{ field: "investigateModel", label: "Investigate model" },
	{
		field: "delivery",
		label: "Delivery: merge (local merge) or pr (push and open a pull request)",
	},
	{ field: "remote", label: "Git remote for pull requests (default origin)" },
	{
		field: "autoApprove",
		label:
			"Auto-approve: off, or when-green (checks green and AI review passed; only with delivery pr)",
	},
	{
		field: "goalDelivery",
		label:
			"Goal delivery: local (a goal's branch stays on the machine) or pr (push it, one draft pull request per goal)",
	},
	{
		field: "prMergeMethod",
		label: "Merge method of a goal's pull request: merge, squash or rebase",
	},
	{ field: "tokenBudget", label: "Token budget per task (empty: no limit)" },
	{
		field: "goalTokenBudget",
		label: "Бюджет токенов на цель (пусто: без лимита)",
	},
	{
		field: "roundTokenLimit",
		label:
			"Token limit of one builder round (used when there is no task budget)",
	},
	{
		field: "maxRunning",
		label:
			"Max running (0 to 20): Tasks in To start begin by themselves while fewer than this many run; 0 keeps the queue manual",
	},
	{
		field: "maxWaitHours",
		label: "Longest one wait of the evaluator, in hours (1 to 24)",
	},
	{
		field: "threads",
		label:
			"Agent threads: tidy (service threads hidden in bb, a done or canceled task's threads archived after 10 minutes) or keep (all stay visible)",
	},
	{
		field: "watchdog",
		label:
			"Зависшие задачи: on (задачу без признаков жизни Gaffer один раз подталкивает, потом отдаёт вам) или off",
	},
];

const FORM_FIELDS: ReadonlySet<string> = new Set([
	...INPUT_FIELDS.map((input) => input.field),
	"presetName",
	"verify",
	"runbook",
	"humanCheck",
]);

// The form field an issue belongs to: its path's first segment (ADR 0028).
const fieldOf = (issue: SettingsIssue) => issue.field.replace(/\..*$/s, "");

export const issuesOf = (issues: readonly SettingsIssue[], field: string) =>
	issues.filter((issue) => fieldOf(issue) === field);

// "" issues and issues with no matching form field, shown at the top.
export const topIssues = (issues: readonly SettingsIssue[]) =>
	issues.filter((issue) => !FORM_FIELDS.has(fieldOf(issue)));
