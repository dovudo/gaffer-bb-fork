import type { ProjectSettings } from "../board/ui.js";
import type { Screen } from "./screen.js";

// The screen a person last opened or closed to, by trackerId, for this page session; a project with no
// entry falls back to screenOf's rule (ADR 0026).
export type OpenedScreens = ReadonlyMap<string, Screen>;

// Settings as projectSettings loaded them from a valid row.
export type LoadedSettings = NonNullable<ProjectSettings["settings"]>;
export type VerifyCommand = LoadedSettings["verify"][number];

// The settings form as text fields; `verify` is `name=run` lines (ADR 0028).
export interface SettingsDraft {
	base: string;
	verify: string;
	install: string;
	maxAttempts: string;
	pushAttempts: string;
	worktreeRoot: string;
	repoPath: string;
	machineId: string;
	presetName: string;
	investigateModel: string;
	delivery: string;
	remote: string;
	autoApprove: string;
	// local or pr (ADR 0075).
	goalDelivery: string;
	// merge, squash or rebase.
	prMergeMethod: string;
	tokenBudget: string;
	goalTokenBudget: string;
	roundTokenLimit: string;
	// Multi-line text; emptied is null (ADR 0055).
	runbook: string;
	maxWaitHours: string;
	// Tasks of the project that run at once; 0 keeps the To start queue manual (ADR 0059).
	maxRunning: string;
	// always or gated (ADR 0056).
	humanCheck: string;
	// tidy or keep (ADR 0072).
	threads: string;
	// on or off (ADR 0086).
	watchdog: string;
}
