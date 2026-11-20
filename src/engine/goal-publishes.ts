import { readGoal } from "../goals/index.js";
import { GoalDelivery } from "../settings/index.js";
import type { Engine } from "./types.js";

// Whether a goal is published (ADR 0075): it has a branch and its project's goalDelivery is pr.
export const publishesGoal = (engine: Engine, goalId: string): boolean => {
	const goal = engine.store.getTaskById(goalId);

	if (!goal || !readGoal(engine.store, goalId)) {
		return false;
	}

	try {
		return (
			engine.store.getSettings(goal.projectId).goalDelivery === GoalDelivery.Pr
		);
	} catch {
		return false;
	}
};
