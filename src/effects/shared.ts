import type { Result } from "gaffer";
import { type BoardData, StageName } from "../flow/index.js";
import type { Ports } from "./ports.js";

export const goTo = (stage: string): Result<BoardData> => ({ goto: stage });

// Park the task for a person, with the reason shown in its rail. The reason replaces whatever stopped the
// task before: the budget stop (data.budgetStage, which "continue with a new limit" would act on) and the
// engine's failed-effect park end here. The budget's own park is budgetStopResult.
export const needsHuman = (reason: string): Result<BoardData> => ({
	data: ({ budgetStage: _stopped, effectError: _failed, ...latest }) => ({
		...latest,
		reason,
	}),
	goto: StageName.NeedsHuman,
});

export const note = (ports: Ports, taskId: string, body: string) => {
	ports.comment(taskId, `Gaffer: ${body}`);
};
