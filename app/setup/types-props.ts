import type {
	DescribeFlowResult,
	FlowPreview,
	SetupState,
} from "../../src/board/ui.js";
import type { DraftPoll } from "./types.js";

export interface ChooseProps {
	kanban: SetupState["templates"]["kanban"];
	pending: boolean;
	pick: (spec: unknown) => void;
}

// `blocked` is setupState's describeBlocked; Describe runs useDescribe and useDraft. A Done draft offers
// Preview draft, which calls show with its preview; it is never shown on its own.
export interface DescribeProps {
	trackerId: string;
	blocked: string | null;
	openSettings: () => void;
	show: (preview: FlowPreview) => void;
}

// Preview runs useApply: Apply is disabled when `same` or while pending. An ok preview offers Preview
// again next to an apply refusal (STALE_FLOW included): it calls clear, then again.
export interface PreviewProps {
	trackerId: string;
	preview: FlowPreview;
	close: () => void;
	back: () => void;
	// usePreview's pick of this preview's spec.
	again: () => void;
}

// The started describe thread and its useDraft poll.
export interface DraftStatusProps {
	started: DescribeFlowResult;
	draft: DraftPoll;
	show: (preview: FlowPreview) => void;
}
