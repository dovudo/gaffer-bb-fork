import type { Result } from "gaffer";
import type { Decision } from "../evaluator/index.js";
import { type BoardData, resetEvaluation } from "../flow/index.js";
import { needsHuman } from "./shared.js";
import type { EvaluateParams } from "./types.js";

// A route turned into the engine's result (ADR 0052). A finished task starts over for the next run; a round that
// goes back keeps the counters and the instructions; a task for a person keeps the counters for the panel.
export const resultOf = (
	decision: Decision,
	params: EvaluateParams,
): Result<BoardData> => {
	const { route } = decision;
	const counted = (latest: BoardData): BoardData => {
		const { evalCut: _cut, ...rest } = latest;

		// A new round: the checks may fail again from the start (verify counts attempts per round).
		return { ...rest, ...decision.data, attempts: 0, reason: null };
	};

	switch (route.to) {
		case "done":
			return {
				data: (latest) => ({ ...resetEvaluation(latest), reason: null }),
				goto: route.human ? params.human : params.done,
			};
		case "rework":
			return {
				data: (latest) => ({ ...counted(latest), evalNext: route.next }),
				goto: params.rework,
			};
		case "wait":
			// The effect turns a wait into a hand-over before this when the flow has no waiting stage.
			if (params.wait === undefined) {
				throw new Error("a wait route needs the block's wait stage");
			}

			return {
				data: (latest) => ({
					...counted(latest),
					waitUntil: route.until,
					waitFor: route.waitFor,
					evalNext: `The wait is over: check ${route.waitFor}, update PROGRESS.md.`,
				}),
				goto: params.wait,
			};
		case "human":
			return parked(route.reason, decision);
	}
};

const parked = (reason: string, decision: Decision): Result<BoardData> => {
	const stopped = needsHuman(reason);

	return {
		...stopped,
		data: (latest) => {
			const { evalCut: _cut, ...rest } = latest;

			return {
				...(stopped.data ? stopped.data(rest) : rest),
				...decision.data,
				evalNext: null,
			};
		},
	};
};
