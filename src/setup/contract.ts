import {
	flowPreviewInput,
	setupApplyInput,
	setupApplyOutput,
	setupStateOutput,
	trackerInput,
} from "./schemas.js";
import {
	describeFlowInput,
	describeFlowOutput,
	flowDraftInput,
	flowDraftOutput,
} from "./schemas-draft.js";
import { flowPreviewOutput } from "./schemas-preview.js";
import {
	projectSettingsOutput,
	saveSettingsInput,
	saveSettingsOutput,
} from "./schemas-settings.js";

// Spread into the board contract (ADRs 0026–0028).
export const setupContract = {
	setupState: { input: trackerInput, output: setupStateOutput },
	flowPreview: { input: flowPreviewInput, output: flowPreviewOutput },
	setupApply: { input: setupApplyInput, output: setupApplyOutput },
	describeFlow: { input: describeFlowInput, output: describeFlowOutput },
	flowDraft: { input: flowDraftInput, output: flowDraftOutput },
	projectSettings: { input: trackerInput, output: projectSettingsOutput },
	saveSettings: { input: saveSettingsInput, output: saveSettingsOutput },
};
