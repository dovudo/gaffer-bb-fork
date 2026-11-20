import type { TaskDetail } from "../../../src/board/ui.js";
import { GoalBranchSection } from "./goal-branch.js";
import { GoalDecision } from "./goal-decision.js";
import { useGoal } from "./use-goal.js";

// A goal with its own branch (ADR 0075): the merge decision once its tasks are done, and the branch.
export const GoalSection = (props: { detail: TaskDetail }) => {
	const calls = useGoal(props.detail.task.key);

	if (!props.detail.goalBranch) {
		return null;
	}

	return (
		<>
			<GoalDecision detail={props.detail} calls={calls} />
			<GoalBranchSection
				key={props.detail.goalBranch.branch}
				detail={props.detail}
				calls={calls}
			/>
		</>
	);
};
