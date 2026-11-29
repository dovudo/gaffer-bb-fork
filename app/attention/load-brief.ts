import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import {
	briefAcceptRow,
	CHANGED_SINCE,
	gateOf,
	ownerSubmission,
	readyBrief,
	sameStop,
} from "../../src/ui/index.js";
import { decisionOf } from "../detail/banner/decision-of.js";
import {
	stageEffect,
	submitDecision,
} from "../detail/banner/submit-decision.js";
import { detachedActions } from "../detail/detached-actions.js";
import { offerRule } from "../rules/index.js";
import type { BoardStore, Rpc } from "../shared/index.js";
import type { Loaded } from "./types.js";

type Board = Pick<BoardStore, "act" | "markHuman" | "approve">;

// A briefed task: the decision card's «Ответить» with the brief's option (ADR 0069), read fresh, and read once more
// right before it runs: a task that moved on since gets nothing (ADR 0090).
export const loadBrief = async (
	rpc: Rpc,
	board: Board,
	layout: BoardLayout | null,
	row: BoardRow,
): Promise<Loaded | null> => {
	const [detail, questions] = await Promise.all([
		rpc.call("task", { key: row.key }),
		rpc.call("questionList", { key: row.key }),
	]);
	const decision = decisionOf(detail, layout, questions);
	const owner = readyBrief(decision?.owner);

	if (!decision || !owner) {
		return null;
	}

	const actions = detachedActions(rpc, board, row.key, detail.task.version);

	return {
		row: briefAcceptRow(detail.task, owner, detail.actions, gateOf(detail)),
		answer: async (index) => {
			const option = owner.options[index];

			if (!option) {
				return "Такого варианта больше нет.";
			}

			if (!sameStop(detail, await rpc.call("task", { key: row.key }))) {
				return CHANGED_SINCE;
			}

			const sent = ownerSubmission(
				decision,
				detail.actions,
				option,
				option.message,
			);
			const done = await submitDecision(
				rpc,
				stageEffect(actions, detail.actions),
				sent,
			);

			// «Не спрашивать о таком?» under the row, as on the card (ADR 0077).
			if (done.refused === null) {
				offerRule({
					taskKey: row.key,
					projectId: detail.task.tracker,
					projectName: detail.tracker?.projectName ?? null,
					owner,
					option,
					actions: detail.actions,
				});
			}

			return done.refused;
		},
	};
};
