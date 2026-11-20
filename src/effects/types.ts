import type { Result } from "gaffer";
import type { z } from "zod";
import type { BoardData } from "../flow/index.js";
import type { GoalBase } from "../goals/index.js";
import type { Settings } from "../settings/index.js";
import type { Store } from "../store/index.js";
import type {
	aiReviewParams,
	answerParams,
	approvalGateParams,
	approveParams,
	approvePlanParams,
	askParams,
	buildParams,
	checkPrParams,
	claimParams,
	customParams,
	escalateParams,
	evaluateParams,
	gotoParams,
	investigateParams,
	mergeParams,
	notifyParams,
	openPrParams,
	planParams,
	raiseBudgetParams,
	rebuildParams,
	retryParams,
	revertParams,
	reworkParams,
	rewritePlanParams,
	stopThenParams,
	verifyParams,
	wakeParams,
	workdirParams,
} from "./params.js";

// The JSON-serializable result of the durable `settings` step.
// The settings an effect of a task sees (ADR 0075): for a task of a goal with a branch, `base` is the goal's
// branch, `delivery` is the local merge (the goal's pull request is the delivery) and `goal` says so, with the
// project's own base to make the goal's branch from.
export type TaskSettings = Settings & {
	goal?: GoalBase & {
		project: Pick<Settings, "base" | "delivery" | "remote">;
	};
};

export type SettingsRead = { settings: TaskSettings } | { error: string };

// What the settings getter reads; effects themselves see only `Ports.settings`.
export type SettingsStore = Pick<
	Store,
	| "getTaskById"
	| "getProject"
	| "getSettings"
	| "settingsConfigured"
	| "getGoalBranch"
>;

// The JSON-serializable `custom cwd` step result (ADR 0035); worktree = data.worktreePath ?? null.
export type CwdFound = {
	root: string;
	cwd: string;
	worktree: string | null;
	key: string;
	prefix: string;
};
export type CwdRead = CwdFound | { error: string };

// A custom effect's note body (without the `Gaffer: ` prefix) and its routing.
export type CustomOutcome = { body: string; result: Result<BoardData> };

export type Shas = { baseSha: string | null; mergedSha: string | null };

export type GotoParams = z.infer<typeof gotoParams>;
export type StopThenParams = z.infer<typeof stopThenParams>;
export type NotifyParams = z.infer<typeof notifyParams>;
export type EscalateParams = z.infer<typeof escalateParams>;
export type AskParams = z.infer<typeof askParams>;
export type AnswerParams = z.infer<typeof answerParams>;
export type ClaimParams = z.infer<typeof claimParams>;
export type BuildParams = z.infer<typeof buildParams>;
export type VerifyParams = z.infer<typeof verifyParams>;
export type ApproveParams = z.infer<typeof approveParams>;
export type MergeParams = z.infer<typeof mergeParams>;
export type ReworkParams = z.infer<typeof reworkParams>;
export type InvestigateParams = z.infer<typeof investigateParams>;
export type RebuildParams = z.infer<typeof rebuildParams>;
export type RaiseBudgetParams = z.infer<typeof raiseBudgetParams>;
export type RetryParams = z.infer<typeof retryParams>;
export type RevertParams = z.infer<typeof revertParams>;
export type CustomParams = z.infer<typeof customParams>;
export type AiReviewParams = z.infer<typeof aiReviewParams>;
export type WorkdirParams = z.infer<typeof workdirParams>;
export type OpenPrParams = z.infer<typeof openPrParams>;
export type CheckPrParams = z.infer<typeof checkPrParams>;
export type ApprovalGateParams = z.infer<typeof approvalGateParams>;
export type PlanParams = z.infer<typeof planParams>;
export type ApprovePlanParams = z.infer<typeof approvePlanParams>;
export type RewritePlanParams = z.infer<typeof rewritePlanParams>;
export type WakeParams = z.infer<typeof wakeParams>;
export type EvaluateParams = z.infer<typeof evaluateParams>;
