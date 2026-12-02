// Which section of the Focus view a task belongs to (ADR 0093): a decision only the owner takes, a start question
// (a pending triage proposal, ADR 0063), an agent at work, or none.
import { LaneId } from "./lane-table.js";
import { inReview, needsYou } from "./needs-you.js";

export enum FocusSection {
	Decide = "decide",
	Start = "start",
	Running = "running",
}

export type FocusRow = {
	attention: boolean;
	effectError?: unknown;
	proposal?: unknown;
	review?: unknown;
	openQuestions?: number | undefined;
};

// The lanes where an engine step runs: an agent plans, builds or is checked.
const RUNNING: readonly LaneId[] = [
	LaneId.Planning,
	LaneId.Working,
	LaneId.Checking,
];
const CLOSED: readonly LaneId[] = [LaneId.Done, LaneId.Canceled];

// `lane`: the lane of the row's stage (laneOfStage), undefined while the layout is not loaded.
export const focusSectionOf = (
	row: FocusRow,
	lane: LaneId | undefined,
): FocusSection | null => {
	if (lane !== undefined && CLOSED.includes(lane)) {
		return null;
	}

	if (row.proposal) {
		return FocusSection.Start;
	}

	if (needsYou(row) || inReview(row) || (row.openQuestions ?? 0) > 0) {
		return FocusSection.Decide;
	}

	return lane !== undefined && RUNNING.includes(lane)
		? FocusSection.Running
		: null;
};
