import type { Result } from "gaffer";
import { type BoardData, StageName } from "../flow/index.js";
import type { PinnedSpec } from "./types.js";

// A data transform of the pinned effect never drops the pin.
export const keepPin = (result: Result<BoardData>): Result<BoardData> => {
	const { data: change, ...rest } = result;

	if (!change) {
		return result;
	}

	return {
		...rest,
		data: (latest) => ({
			...change(latest),
			...(Object.hasOwn(latest, "flowVersionId")
				? { flowVersionId: latest.flowVersionId }
				: {}),
		}),
	};
};

// A task that leaves needs_human is no longer stopped by the budget nor parked for a failed effect: both
// marks go with it (the budget park and the engine's own park set them, and both end in needs_human).
export const leaveMarks = (
	result: Result<BoardData>,
	data: BoardData,
): Result<BoardData> => {
	const { data: change, ...rest } = result;
	const marked = Boolean(data.budgetStage || data.effectError);

	if (!marked || !result.goto || result.goto === StageName.NeedsHuman) {
		return result;
	}

	return {
		...rest,
		data: ({ budgetStage: _stopped, effectError: _failed, ...latest }) =>
			change ? change(latest) : latest,
	};
};

// A registered name the pinned spec lacks parks the task for a person.
export const missingEffect = (
	effectName: string,
	read: PinnedSpec,
): Result<BoardData> => {
	const reason = `effect ${effectName} is not in flow version ${read.version ?? "built-in"}`;

	return {
		data: (latest) => ({ ...latest, reason }),
		goto: StageName.NeedsHuman,
	};
};
