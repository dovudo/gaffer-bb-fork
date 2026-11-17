import {
	type BoardLayout,
	Column,
	type TaskDetail,
} from "../../../src/board/ui.js";
import {
	type DecisionBrief,
	decisionBrief,
	kanbanColumnOf,
	laneOfStage,
	lastStopReason,
	showsConflictActions,
	showsDecisionCard,
} from "../../../src/ui/index.js";
import { useQuery } from "../../shared/index.js";
import { questionStore } from "../questions/index.js";

/** The decision card's brief for a task in the Needs you lane (null elsewhere), from the task and its questions. */
export const useDecision = (
	detail: TaskDetail,
	layout: BoardLayout | null,
): DecisionBrief | null => {
	const { value: questions } = useQuery(questionStore, detail.task.key);
	const lane = layout ? laneOfStage(layout, detail.stage) : undefined;

	if (!showsDecisionCard(detail, lane)) {
		return null;
	}

	return decisionBrief({
		parked: kanbanColumnOf(detail) === Column.NeedsHuman,
		reason: lastStopReason(detail.history),
		actions: detail.actions,
		questions: questions ?? [],
		comments: detail.comments,
		conflict: showsConflictActions(detail.ledger),
		retry: detail.outageRetry ?? null,
	});
};
