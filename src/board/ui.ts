import type { z } from "zod";
import type { attention, tracker } from "./schema-row.js";

export { kanbanMove } from "../flow/moves.js";
export { isStageName } from "../flow/rules.js";
export { EffectName, Tone } from "../flow/types.js";
export { GoalPhase } from "../goals/types.js";
export { ChecksState } from "../pr/checks-state.js";
export { ReviewMark } from "../precheck/types.js";
export { HealthState } from "../project-health/state.js";
export { GoalDelivery, MergeMethod } from "../settings/delivery.js";
export { DraftState } from "../setup/draft-state.js";
export type {
	DescribeFlowResult,
	FlowDraft,
	FlowPreview,
	PreviewColumn,
	ProjectSettings,
	SaveSettingsResult,
	SettingsIssue,
	SetupState,
} from "../setup/types-rpc.js";
export { ColumnRole } from "../spec/column-role.js";
export { DragRule } from "../spec/drag.js";
export { Priority, Stage } from "../store/types.js";
// What the board UI may import. The app bundle runs in the browser, so it cannot use
// index.ts (handlers, engine); this entry holds only enums, frozen tables, pure lookups and types.
// Files outside ADR 0012's set (ADR 0022) have only `import type` lines, ../flow/types.js (./types.js
// in src/flow), ./button-effects.js, or ../store/types.js for column.ts; ../setup/draft-state.js has none
// (ADR 0027).
export {
	ALL_TRACKER,
	ALL_TRACKER_ID,
	isAllTracker,
	PICK_PROJECT,
} from "./all-tracker.js";
export { BUTTON_EFFECTS, ButtonId } from "./button-effects.js";
export { Column, columnOfStageId } from "./column.js";
export type { BacklogCardView } from "./contract-backlog.js";
export type { NewTaskOptions } from "./contract-new-task.js";
export { GoalPrAct } from "./goal-act-kind.js";
export type { GoalBranchView } from "./goal-rows.js";
export type { CycleBrief, CycleView } from "./schema-cycle.js";
export type { TaskDetail, WriteResult } from "./schema-detail.js";
export type { Bottleneck, FlowStats, LaneFlow } from "./schema-flow.js";
export type { HealthView } from "./schema-health.js";
export type {
	BoardLayout,
	LayoutAction,
	LayoutColumn,
} from "./schema-layout.js";
export type {
	ReturnNotice,
	ReviewDecision,
	ReviewView,
} from "./schema-review-lane.js";
export type { ReviewersView } from "./schema-reviewers.js";
export type { ActivityEvent, BoardRow, LedgerSummary } from "./schema-row.js";
export type { DetailStageFields, RowStageFields } from "./schema-stage.js";
export type { TaskSteps } from "./schema-stubs.js";
export type { DecidedData, InboxData } from "./schema-sync.js";
export { STOP_EFFECTS } from "./stop-effects.js";
export type { ButtonEffects, StopEffects } from "./types-buttons.js";

export type Tracker = z.infer<typeof tracker>;
export type Attention = z.infer<typeof attention>;
