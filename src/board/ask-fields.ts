import { StageName } from "../flow/index.js";
import { type CoreTask, stageOf } from "./engine-tasks.js";
import type { FirstQuestion } from "./question-counts.js";

// What the card's one-line question reads (ADR 0067): the open owner question and the parked task's stop reason.
export const askFields = (
	question: FirstQuestion | undefined,
	core: CoreTask | undefined,
) => {
	const reason =
		stageOf(core) === StageName.NeedsHuman ? core?.data.reason : undefined;

	return {
		...(question ? { ownerQuestion: question } : {}),
		...(reason ? { stopReason: reason } : {}),
	};
};
