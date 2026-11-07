import type {
	DescribeFlowResult,
	FlowDraft,
	FlowPreview,
	SetupState,
} from "../../src/board/ui.js";
import type { QuerySnapshot } from "../shared/index.js";

// useDraft's result: the last flowDraft result (null before the first) and its RPC error.
export interface DraftPoll {
	result: FlowDraft | null;
	error: string | null;
	// canRecheck of the result and the idle streak, or an RPC error.
	canRecheck: boolean;
	// Resets the idle streak and polls again.
	recheck: () => void;
}

// useDescribe's result: the describeFlow answer (null before it) and the RPC error.
export interface DescribeState {
	started: DescribeFlowResult | null;
	pending: boolean;
	error: string | null;
	start: (description: string) => void;
}

// usePreview's result: the preview shown, from flowPreview of a picked spec or from a Done draft.
export interface PreviewState {
	preview: FlowPreview | null;
	pending: boolean;
	error: string | null;
	pick: (spec: unknown) => void;
	show: (preview: FlowPreview) => void;
	back: () => void;
}

// useApply's result. `issues` are setupApply's refusal (STALE_FLOW included), or the RPC error; clear
// empties them before Preview again.
export interface ApplyState {
	pending: boolean;
	issues: string[];
	// setupApply with the preview's spec and baseVersion; calls close on ok.
	apply: (spec: unknown, baseVersion: number | null) => void;
	clear: () => void;
}

// SetupView reads implicitFlow from setup's data.
export interface SetupViewProps {
	trackerId: string;
	setup: QuerySnapshot<SetupState>;
	close: () => void;
	openSettings: () => void;
}
