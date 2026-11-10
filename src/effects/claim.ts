import type { Effect } from "gaffer";
import { type BoardData, resetEvaluation } from "../flow/index.js";
import { claimSteps } from "./claim-steps.js";
import { linkProblem } from "./link-guard.js";
import type { Ports } from "./ports.js";
import { messageOf, say } from "./say.js";
import { readSettings } from "./settings.js";
import { needsHuman } from "./shared.js";
import type { ClaimParams } from "./types.js";

export const claimEffect = (
	ports: Ports,
	{ next }: ClaimParams,
): Effect<BoardData> => ({
	run: async (run) => {
		try {
			const read = await readSettings(ports, run);

			if ("error" in read) {
				throw new Error(read.error);
			}

			const problem = await linkProblem(ports, run, read.settings);

			if (problem) {
				await say(ports, run, problem);

				return needsHuman(problem);
			}

			const claimed = await claimSteps(ports, run, read.settings);

			return {
				data: ({ threadId: _previous, budgetStage: _stopped, ...latest }) => ({
					...resetEvaluation(latest),
					...claimed,
					attempts: 0,
					aiReviewRound: null,
					reason: null,
				}),
				goto: next,
			};
		} catch (error) {
			const reason = `claim failed: ${messageOf(error)}`;

			await say(ports, run, reason);

			return needsHuman(reason);
		}
	},
});
