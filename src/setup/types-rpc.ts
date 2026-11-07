import type { z } from "zod";
import type {
	flowPreviewInput,
	refused,
	setupApplyInput,
	setupApplyOutput,
	setupStateOutput,
	trackerInput,
} from "./schemas.js";
import type {
	describeFlowInput,
	describeFlowOutput,
	flowDraftInput,
	flowDraftOutput,
} from "./schemas-draft.js";
import type { flowPreviewOutput, previewColumn } from "./schemas-preview.js";
import type {
	projectSettingsOutput,
	saveSettingsInput,
	saveSettingsOutput,
	settingsIssue,
} from "./schemas-settings.js";

// RPC shapes, inferred from the setup contract's schemas.
export type TrackerInput = z.infer<typeof trackerInput>;
export type FlowPreviewInput = z.infer<typeof flowPreviewInput>;
export type Refused = z.infer<typeof refused>;
export type SetupState = z.infer<typeof setupStateOutput>;
export type PreviewColumn = z.infer<typeof previewColumn>;
export type FlowPreview = z.infer<typeof flowPreviewOutput>;
export type SetupApplyInput = z.infer<typeof setupApplyInput>;
export type SetupApplyResult = z.infer<typeof setupApplyOutput>;
export type DescribeFlowInput = z.infer<typeof describeFlowInput>;
export type DescribeFlowResult = z.infer<typeof describeFlowOutput>;
export type FlowDraftInput = z.infer<typeof flowDraftInput>;
export type FlowDraft = z.infer<typeof flowDraftOutput>;
export type SettingsIssue = z.infer<typeof settingsIssue>;
export type ProjectSettings = z.infer<typeof projectSettingsOutput>;
export type SaveSettingsInput = z.infer<typeof saveSettingsInput>;
export type SaveSettingsResult = z.infer<typeof saveSettingsOutput>;
