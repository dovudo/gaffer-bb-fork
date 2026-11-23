import { verifyText } from "./settings-verify.js";
import type { LoadedSettings, SettingsDraft } from "./types-setup.js";

// The settings form's fields by how settingsPatchOf reads their text (ADR 0028).
type TextField = "base" | "worktreeRoot" | "investigateModel" | "remote";
type NullableField =
	| "install"
	| "repoPath"
	| "machineId"
	| "presetName"
	| "runbook";
type AttemptsField = "maxAttempts" | "pushAttempts";

// Non-nullable text: an emptied field is an issue.
export const TEXT_FIELDS: readonly TextField[] = [
	"base",
	"worktreeRoot",
	"investigateModel",
	"remote",
];
// An emptied field is null.
export const NULLABLE_FIELDS: readonly NullableField[] = [
	"install",
	"repoPath",
	"machineId",
	"presetName",
	"runbook",
];
export const ATTEMPTS_FIELDS: readonly AttemptsField[] = [
	"maxAttempts",
	"pushAttempts",
];

// The form's text for loaded settings; null fields are "".
export const settingsDraft = (settings: LoadedSettings): SettingsDraft => ({
	base: settings.base,
	verify: verifyText(settings.verify),
	install: settings.install ?? "",
	maxAttempts: String(settings.maxAttempts),
	pushAttempts: String(settings.pushAttempts),
	worktreeRoot: settings.worktreeRoot,
	repoPath: settings.repoPath ?? "",
	machineId: settings.machineId ?? "",
	presetName: settings.presetName ?? "",
	investigateModel: settings.investigateModel,
	delivery: settings.delivery,
	remote: settings.remote,
	autoApprove: settings.autoApprove,
	goalDelivery: settings.goalDelivery,
	prMergeMethod: settings.prMergeMethod,
	tokenBudget:
		settings.tokenBudget === null ? "" : String(settings.tokenBudget),
	goalTokenBudget:
		settings.goalTokenBudget === null ? "" : String(settings.goalTokenBudget),
	roundTokenLimit: String(settings.roundTokenLimit),
	runbook: settings.runbook ?? "",
	maxWaitHours: String(settings.maxWaitHours),
	maxRunning: String(settings.maxRunning),
	humanCheck: settings.humanCheck,
	threads: settings.threads,
	watchdog: settings.watchdog,
});
