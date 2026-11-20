import type { PrStatus } from "../pr/index.js";
import { Stage } from "../store/index.js";
import { type GoalChild, GoalPhase, type GoalState } from "./types.js";

// Where a published goal stands (ADR 0075). Only a goal of a project with goalDelivery pr has a phase other
// than Building: a local goal closes by itself as before.
export const goalPhaseOf = (
	state: GoalState,
	children: readonly GoalChild[],
	status: PrStatus | undefined,
	publishes: boolean,
): GoalPhase => {
	if (!publishes) {
		return GoalPhase.Building;
	}

	if (status?.state === "MERGED") {
		return GoalPhase.Merged;
	}

	if (state.pr && status?.state === "CLOSED") {
		return GoalPhase.Closed;
	}

	const finished =
		children.some((child) => child.stage === Stage.Done) &&
		children.every(
			(child) => child.stage === Stage.Done || child.stage === Stage.Canceled,
		);

	if (!finished) {
		return GoalPhase.Building;
	}

	if (state.note !== null) {
		return GoalPhase.Blocked;
	}

	return state.pr ? GoalPhase.Review : GoalPhase.Building;
};
