import { sha256 } from "./custom-subject.js";
import type { CustomParams, CwdFound } from "./types.js";

// The GAFFER_* variables a custom effect's child gets (ADR 0033).
export const customEnv = (
	taskId: string,
	found: CwdFound,
	params: CustomParams,
	stepKey: string,
): Record<string, string> => ({
	GAFFER_TASK_ID: taskId,
	GAFFER_TASK_KEY: found.key,
	GAFFER_PROJECT: found.prefix,
	GAFFER_REPO_PATH: found.root,
	GAFFER_WORKTREE: found.worktree ?? "",
	GAFFER_STEP_KEY: stepKey,
	GAFFER_STEP_ID: sha256(stepKey).slice(0, 16),
	GAFFER_TIMEOUT_SECONDS: String(params.timeoutSeconds),
});
