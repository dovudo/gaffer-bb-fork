import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import {
	type AcceptRow,
	briefAcceptRow,
	defaultPicks,
	gateOf,
	hermesAcceptRow,
	ownerSubmission,
	pickAnswer,
	readyBrief,
} from "../../src/ui/index.js";
import { decisionOf } from "../detail/banner/decision-of.js";
import {
	stageEffect,
	submitDecision,
} from "../detail/banner/submit-decision.js";
import { detachedActions } from "../detail/detached-actions.js";
import { offerRule } from "../rules/index.js";
import type { BoardStore, Rpc } from "../shared/index.js";

// A row of the panel and how to answer it with option `index`: null when it went through, else the refusal.
export type Loaded = {
	row: AcceptRow;
	answer: (index: number) => Promise<string | null>;
};

type Board = Pick<BoardStore, "act" | "markHuman" | "approve">;

// A mirrored Hermes card that asks to choose: «Ответить» of its card with the option picked.
const loadHermes = async (rpc: Rpc, row: BoardRow): Promise<Loaded | null> => {
	const view = await rpc.call("hermesGet", { key: row.key });
	const accept = view && hermesAcceptRow(row, view);

	return view && accept
		? {
				row: accept,
				answer: async (index) => {
					const { answer } = pickAnswer(view, defaultPicks(view), index, null);
					const done = await rpc.call("hermesAnswer", {
						key: row.key,
						...answer,
					});

					return done.ok ? null : (done.message ?? "Hermes не принял ответ.");
				},
			}
		: null;
};

// A briefed task: the decision card's «Ответить» with the brief's option (ADR 0069), read fresh.
const loadBrief = async (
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

export const loadAccept = (
	rpc: Rpc,
	board: Board,
	layout: BoardLayout | null,
	row: BoardRow,
) => (row.hermes ? loadHermes(rpc, row) : loadBrief(rpc, board, layout, row));
