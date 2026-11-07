import { setupApply } from "./apply.js";
import { draftHandlers } from "./handlers-draft.js";
import { settingsHandlers } from "./handlers-settings.js";
import { flowPreview } from "./preview.js";
import { setupState } from "./state.js";
import type { SetupPorts } from "./types.js";
import type {
	FlowPreviewInput,
	SetupApplyInput,
	TrackerInput,
} from "./types-rpc.js";

// Spread into boardHandlers (ADR 0026).
export const setupHandlers = (ports: SetupPorts) => ({
	setupState: (input: TrackerInput) => setupState(ports, input.trackerId),
	flowPreview: (input: FlowPreviewInput) =>
		flowPreview(ports, input.trackerId, input.spec),
	setupApply: (input: SetupApplyInput) => setupApply(ports, input),
	...draftHandlers(ports),
	...settingsHandlers(ports),
});
