import {
	AutoApprove,
	Delivery,
	GoalDelivery,
	type Settings,
} from "../settings/index.js";
import type { Project, Store } from "../store/index.js";

const presetText = (store: Store, name: string | null) => {
	if (name === null) {
		return "- (none set)";
	}

	return store.getPreset(name) ? name : `${name} (missing)`;
};

const repoText = (project: Project, repoPath: string | null) => {
	if (repoPath !== null) {
		return repoPath;
	}

	return project.bbProjectId
		? "- (uses linked bb project)"
		: "- (none: set --repo-path)";
};

const deliveryText = ({ delivery, remote }: Settings) =>
	delivery === Delivery.Pr
		? `pr (push to ${remote}, open a pull request)`
		: "merge (local fast-forward)";

const autoApproveText = ({ autoApprove }: Settings) =>
	autoApprove === AutoApprove.WhenGreen
		? "when-green (checks green and AI review passed go straight to a pull request)"
		: "off (a person approves)";

const goalDeliveryText = ({ goalDelivery, remote }: Settings) =>
	goalDelivery === GoalDelivery.Pr
		? `pr (push a goal's branch to ${remote}, one draft pull request per goal)`
		: "local (a goal's branch is not pushed)";

// A runbook is long and multi-line; show its size and first line, `--json` has all of it.
const runbookText = (runbook: string | null) => {
	if (runbook === null) {
		return "- (none)";
	}

	const first = runbook.split("\n")[0] ?? "";
	const head = first.length > 60 ? `${first.slice(0, 60)}...` : first;

	return `${runbook.length} chars: ${head}`;
};

// The `settings show` rows.
export const settingsRows = (
	store: Store,
	project: Project,
	configured: boolean,
	settings: Settings,
): [string, unknown][] => [
	["Project", `${project.prefix} — ${project.name}`],
	[
		"Configured",
		configured ? "yes" : "no (effects go to needs_human until settings set)",
	],
	["Base", settings.base],
	[
		"Verify",
		settings.verify.map(({ name, run }) => `${name}=${run}`).join(", ") ||
			"- (no checks)",
	],
	["Install", settings.install ?? "-"],
	["Max attempts", settings.maxAttempts],
	["Push attempts", settings.pushAttempts],
	["Worktree root", settings.worktreeRoot],
	["Machine", settings.machineId ?? "- (this machine)"],
	["Repo path", repoText(project, settings.repoPath)],
	["Preset", presetText(store, settings.presetName)],
	["Investigate model", settings.investigateModel],
	["Delivery", deliveryText(settings)],
	["Remote", settings.remote],
	["Auto-approve", autoApproveText(settings)],
	["Goal delivery", goalDeliveryText(settings)],
	["PR merge method", settings.prMergeMethod],
	["Token budget", settings.tokenBudget ?? "- (no limit)"],
	["Goal token budget", settings.goalTokenBudget ?? "- (no limit)"],
	["Autonomy", settings.autonomy],
	["Round token limit", settings.roundTokenLimit],
	["Runbook", runbookText(settings.runbook)],
	["Max wait hours", settings.maxWaitHours],
	["Max running", settings.maxRunning],
	["Human check", settings.humanCheck],
	["Threads", settings.threads],
	["Watchdog", settings.watchdog],
];
