import type Database from "better-sqlite3";
import { backlogFlagFunctions } from "./backlog-flags.js";
import { backlogReviewFunctions } from "./backlog-reviews.js";
import { briefFunctions } from "./briefs.js";
import { commentFunctions } from "./comments.js";
import { contractFunctions } from "./contracts.js";
import { coreTaskFunctions } from "./core-tasks.js";
import { edgeFunctions } from "./edges.js";
import { flowMigrationFunctions } from "./flow-migrations.js";
import { flowVersionFunctions } from "./flow-versions.js";
import { goalBranchFunctions } from "./goal-branches.js";
import { hermesFunctions } from "./hermes.js";
import { hermesMirrorFunctions } from "./hermes-mirror.js";
import { intakeFunctions } from "./intake.js";
import { labelFunctions } from "./labels.js";
import { ownerQuestionFunctions } from "./owner-questions.js";
import { planFunctions } from "./plans.js";
import { presetFunctions } from "./presets.js";
import { projectFunctions } from "./projects.js";
import { replyFunctions } from "./replies.js";
import { reviewReturnFunctions } from "./review-returns.js";
import { ruleUseFunctions } from "./rule-uses.js";
import { ruleFunctions } from "./rules.js";
import { settingFunctions } from "./settings.js";
import { stageVisitFunctions } from "./stage-visits.js";
import { syncFunctions } from "./sync.js";
import { taskFileFunctions } from "./task-files.js";
import { taskPinFunctions } from "./task-pins.js";
import { taskPresetFunctions } from "./task-preset.js";
import { taskFunctions } from "./tasks.js";
import { threadTidyFunctions } from "./thread-tidy.js";
import { threadFunctions } from "./threads.js";
import { triageFunctions } from "./triage.js";
import { verdictFunctions } from "./verdicts.js";

export {
	type BacklogFlag,
	BacklogFlagState,
	type NewBacklogFlag,
} from "./backlog-flags.js";
export { type BacklogReview, BacklogReviewState } from "./backlog-reviews.js";
export { BriefState } from "./brief-state.js";
export type { TaskBrief } from "./briefs.js";
export type { GoalBranchRow, PrStatusRow } from "./goal-branches.js";
export type { HermesLink } from "./hermes.js";
export type { IntakePatch, IntakeRow } from "./intake.js";
export type {
	QuestionBrief,
	QuestionChoice,
} from "./owner-question-brief.js";
export {
	type NewQuestion,
	type OpenQuestion,
	type OwnerQuestion,
	QuestionSource,
} from "./owner-questions.js";
export type { ReturnInput, ReviewReturn } from "./review-returns.js";
export {
	type RuleOutcome,
	RuleOutcomeKind,
	ruleOutcomeOf,
	ruleOutcomeText,
	ruleUndecided,
} from "./rule-outcome.js";
export type { NewRuleUse, RuleUse } from "./rule-uses.js";
export { GLOBAL_SCOPE, type NewRule, type Rule } from "./rules.js";
export { isInvalidSettings } from "./settings-error.js";
export { migrations } from "./sql.js";
export type { StageVisit } from "./stage-visits.js";
export { type NewSyncItem, type SyncItem, SyncStatus } from "./sync.js";
export {
	ProposalKind,
	type ProposalRow,
	ProposalStatus,
	type TriageMark,
	TriageVerdict,
} from "./triage.js";
export {
	type Comment,
	CommentKind,
	type CoreTask,
	type FlowMigration,
	type FlowVersion,
	LiveStatus,
	type Preset,
	Priority,
	type Project,
	REFERENCE_PRESET,
	Stage,
	type Task,
	type TaskPin,
	type TaskThread,
} from "./types.js";

// The database must already be migrated (see `migrations`).
export const createStore = (db: Database.Database) => {
	db.pragma("foreign_keys = ON");
	const tasks = taskFunctions(db);

	return {
		...projectFunctions(db),
		...tasks,
		...edgeFunctions(db),
		...planFunctions(db, tasks.createTask),
		...contractFunctions(db),
		...verdictFunctions(db),
		...intakeFunctions(db),
		...ownerQuestionFunctions(db),
		...labelFunctions(db),
		...commentFunctions(db),
		...presetFunctions(db),
		...threadFunctions(db),
		...threadTidyFunctions(db),
		...replyFunctions(db),
		...coreTaskFunctions(db),
		...settingFunctions(db),
		...flowVersionFunctions(db),
		...taskPinFunctions(db),
		...flowMigrationFunctions(db),
		...stageVisitFunctions(db),
		...briefFunctions(db),
		...triageFunctions(db),
		...hermesFunctions(db),
		...hermesMirrorFunctions(db),
		...syncFunctions(db),
		...goalBranchFunctions(db),
		...ruleFunctions(db),
		...ruleUseFunctions(db),
		...taskFileFunctions(db),
		...backlogReviewFunctions(db),
		...backlogFlagFunctions(db),
		...reviewReturnFunctions(db),
		...taskPresetFunctions(db),
	};
};

export type Store = ReturnType<typeof createStore>;
