import type { BoardLayout, TaskDetail } from "../../../src/board/ui.js";
import type { DecisionBrief } from "../../../src/ui/index.js";
import { decisionOf } from "../../../src/ui/index.js";
import { useQuery } from "../../shared/index.js";
import { questionStore } from "../questions/index.js";

/** The decision card's brief for a task in the Needs you lane (null elsewhere), from the task and its questions,
 * with the briefer's brief of the stop. */
export const useDecision = (
	detail: TaskDetail,
	layout: BoardLayout | null,
): DecisionBrief | null => {
	const { value: questions } = useQuery(questionStore, detail.task.key);

	return decisionOf(detail, layout, questions ?? []);
};
