import type { Effect } from "gaffer";
import { type BoardData, resetEvaluation } from "../flow/index.js";
import { rebuildReason } from "../prompt/index.js";
import type { Ports } from "./ports.js";
import type { RebuildParams } from "./types.js";

export const rebuildEffect = (
	_ports: Ports,
	{ stage }: RebuildParams,
): Effect<BoardData> => ({
	run: async ({ task }) => {
		const reason = rebuildReason(task.data.reason);

		return {
			data: ({ budgetStage: _stopped, ...current }) => ({
				...resetEvaluation(current),
				reason,
				attempts: 0,
				aiReviewRound: null,
			}),
			goto: stage,
		};
	},
});
