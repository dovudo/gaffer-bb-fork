import type { Settings } from "./types.js";

// The `settings set` option that fixes each field; error hints name it.
export const settingFlags: Record<keyof Settings, string> = {
	base: "--base",
	verify: "--verify",
	install: "--install",
	maxAttempts: "--max-attempts",
	pushAttempts: "--push-attempts",
	worktreeRoot: "--worktree-root",
	repoPath: "--repo-path",
	machineId: "--machine",
	presetName: "--preset",
	investigateModel: "--investigate-model",
	delivery: "--delivery",
	remote: "--remote",
	autoApprove: "--auto-approve",
	goalDelivery: "--goal-delivery",
	prMergeMethod: "--pr-merge-method",
	tokenBudget: "--token-budget",
	goalTokenBudget: "--goal-token-budget",
	roundTokenLimit: "--round-token-limit",
	maxWaitHours: "--max-wait-hours",
	maxRunning: "--max-running",
	autonomy: "--autonomy",
	humanCheck: "--human-check",
	runbook: "--runbook",
	threads: "--threads",
};
