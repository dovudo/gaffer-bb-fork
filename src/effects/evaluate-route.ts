import type { Result } from "gaffer";
import type { Decision } from "../evaluator/index.js";
import {
	type BoardData,
	type PreCheck,
	resetEvaluation,
	waitOverText,
} from "../flow/index.js";
import { needsHuman } from "./shared.js";
import type { EvaluateParams } from "./types.js";

// A route turned into the engine's result (ADR 0052). A finished task starts over for the next run; a round that
// goes back keeps the counters and the instructions; a task for a person keeps the counters for the panel.
export const resultOf = (
	decision: Decision,
	params: EvaluateParams,
	// The commit the evaluator judged; recorded with a `done` verdict (ADR 0056).
	judged: string | null = null,
	// The check before Review it passed, kept for the card (ADR 0083).
	preCheck: PreCheck | null = null,
): Result<BoardData> => {
	const { route } = decision;
	const counted = (latest: BoardData): BoardData => {
		const { evalCut: _cut, judgedDone: _done, ...rest } = latest;

		// A new round: the checks may fail again from the start (verify counts attempts per round).
		return { ...rest, ...decision.data, attempts: 0, reason: null };
	};

	switch (route.to) {
		case "done":
			return {
				data: (latest) => ({
					...resetEvaluation(latest),
					reason: null,
					judgedDone: { sha: judged },
					...(preCheck ? { preCheck } : {}),
				}),
				goto: doneTarget(route.human, params),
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
					waitCount: (latest.waitCount ?? 0) + 1,
					evalNext: waitOverText(route.waitFor),
				}),
				goto: params.wait,
			};
		case "human":
			return parked(route.reason, decision);
	}
};

// Where a task the evaluator passed goes (ADR 0056): a person's stage when a gate is open; otherwise, when the flow has
// an `auto` stage, there if the task completes without a person and to `done` if a person checks first.
export const doneTarget = (human: boolean, params: EvaluateParams): string => {
	if (human) {
		return params.human;
	}

	return params.auto !== undefined && params.autoComplete === true
		? params.auto
		: params.done;
};

// A task parked without a verdict (the evaluator did not run) no longer carries an earlier `done` one (ADR 0056).
export const unjudged = (result: Result<BoardData>): Result<BoardData> => ({
	...result,
	data: (latest) => {
		const { judgedDone: _done, ...rest } = latest;

		return result.data ? result.data(rest) : rest;
	},
});

const parked = (reason: string, decision: Decision): Result<BoardData> => {
	const stopped = needsHuman(reason);

	return {
		...stopped,
		data: (latest) => {
			const { evalCut: _cut, judgedDone: _done, ...rest } = latest;

			return {
				...(stopped.data ? stopped.data(rest) : rest),
				...decision.data,
				evalNext: null,
			};
		},
	};
};
