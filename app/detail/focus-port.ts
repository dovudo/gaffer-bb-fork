import type { TaskDetail } from "../../src/board/ui.js";
import type { FocusReads, FocusWrites } from "../../src/ui/index.js";
import { type BoardStore, messageOf, type Rpc } from "../shared/index.js";
import { stageEffect } from "./banner/submit-decision.js";
import { detachedActions } from "./detached-actions.js";

type Board = Pick<BoardStore, "act" | "markHuman" | "approve">;

// The Focus card's reads over RPC (ADR 0094): the same data the server's `queue` reads through the handlers.
export const focusReads = (rpc: Rpc): FocusReads => ({
	task: (key) => rpc.call("task", { key }),
	questions: (key) => rpc.call("questionList", { key }),
	packet: (key) => rpc.call("reviewDecision", { key }),
	hermes: (key) => rpc.call("hermesGet", { key }),
});

// The writes of the task the card shows, by the panel's paths: its stage actions through detachedActions and
// stageEffect (a refused approval throws; its reason is the refusal), its questions, its Hermes card, a comment,
// the start of its proposal through the board's act.
export const focusWrites = (
	rpc: Rpc,
	board: Board,
	detail: TaskDetail,
	answered?: FocusWrites["answered"],
): FocusWrites => {
	const key = detail.task.key;
	const actions = detachedActions(rpc, board, key, detail.task.version);
	const effect = stageEffect(actions, detail.actions);

	return {
		effect: (name, comment) =>
			effect(name, comment).catch((cause: unknown) => messageOf(cause)),
		answer: (id, answer) => rpc.call("questionAnswer", { id, answer }),
		hermesAnswer: (choices, text) =>
			rpc.call("hermesAnswer", { key, choices, text }),
		hermesAct: (act) => rpc.call("hermesAct", { key, act }),
		comment: (text) => actions.comment(text),
		start: async () => {
			await board.act(() => rpc.call("proposalAccept", { key }));

			return null;
		},
		...(answered ? { answered } : {}),
	};
};
