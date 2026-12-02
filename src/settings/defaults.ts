import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	AutoApprove,
	Delivery,
	GoalDelivery,
	MergeMethod,
} from "./delivery.js";
import { Autonomy, HumanCheck, ThreadsMode, WatchdogMode } from "./schema.js";
import type { Settings } from "./types.js";

// No machine or demo values: a project sets its own repo path, preset and checks.
export const defaultSettings: Settings = {
	base: "main",
	verify: [],
	install: null,
	maxAttempts: 2,
	pushAttempts: 3,
	worktreeRoot: join(tmpdir(), "gaffer-bb-worktrees"),
	// Used when the task's project has no linked bb project with a path.
	repoPath: null,
	// Stored settings without it read as this machine, so old rows need no migration.
	machineId: null,
	presetName: null,
	investigateModel: "claude-opus-5-5",
	// Stored settings without these read as the local merge, so old rows need no migration (ADR 0042).
	delivery: Delivery.Merge,
	remote: "origin",
	autoApprove: AutoApprove.Off,
	// Stored settings without these read as today's local goals and a merge commit, so old rows need no migration (ADR 0075).
	goalDelivery: GoalDelivery.Local,
	prMergeMethod: MergeMethod.Merge,
	// Stored settings without it read as no budget, so old rows need no migration.
	tokenBudget: null,
	// Stored settings without it read as no goal budget (ADR 0076).
	goalTokenBudget: null,
	// Stored settings without it read as three million, so old rows need no migration (ADR 0052).
	roundTokenLimit: 3_000_000,
	// Stored settings without it read as a day, so old rows need no migration (ADR 0053).
	maxWaitHours: 24,
	// Stored settings without it read as two, so old rows need no migration (ADR 0059).
	maxRunning: 2,
	// Stored settings without it read as strict, so old rows need no migration.
	autonomy: Autonomy.Strict,
	// Stored settings without it read as always, so old rows need no migration (ADR 0056).
	humanCheck: HumanCheck.Always,
	// Stored settings without it read as tidy, so old rows need no migration (ADR 0072).
	threads: ThreadsMode.Tidy,
	// Stored settings without it read as on, so old rows need no migration (ADR 0086).
	watchdog: WatchdogMode.On,
	// Stored settings without it read as none, so old rows need no migration (ADR 0055).
	runbook: null,
};
