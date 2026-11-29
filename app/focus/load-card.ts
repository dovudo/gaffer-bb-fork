import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import { decisionBriefOf, recommends } from "../../src/ui/index.js";
import { loadAccept } from "../attention/index.js";
import { decisionOf } from "../detail/index.js";
import type { Rpc } from "../shared/index.js";
import type { Board, CardModel } from "./types.js";

// The decision card's data, read fresh as «Принять все рекомендации» reads it (ADR 0074): the task, its questions and,
// for a Review task, its decision packet (ADR 0084). An open question outside the Needs you lane gets the card's
// question brief too.
export const loadCard = async (
	rpc: Rpc,
	board: Board,
	layout: BoardLayout,
	row: BoardRow,
): Promise<CardModel> => {
	const key = { key: row.key };
	const [detail, questions, packet] = await Promise.all([
		rpc.call("task", key),
		rpc.call("questionList", key),
		row.review ? rpc.call("reviewDecision", key) : Promise.resolve(null),
	]);
	const accept = recommends(row)
		? await loadAccept(rpc, board, layout, row)
		: null;
	const decision =
		decisionOf(detail, layout, questions) ??
		((row.openQuestions ?? 0) > 0 ? decisionBriefOf(detail, questions) : null);

	return { detail, decision, accept, packet };
};
