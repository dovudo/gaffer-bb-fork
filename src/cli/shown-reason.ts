import type { EngineState } from "../engine/index.js";
import { StageName } from "../flow/index.js";

// A reason belongs to a stop: shown for a task parked in needs_human, or when the task's pin cannot be read (the
// reason is then that). A task that moved on keeps its last stop's reason in its data; that one is not shown.
export const withShownReason = (
	state: EngineState,
	pinReadable: boolean,
): EngineState =>
	state.stage === StageName.NeedsHuman || !pinReadable
		? state
		: { ...state, reason: null };
