import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import { answerBrief, briefAcceptOf, decisionOf } from "../../src/ui/index.js";
import { focusReads, focusWrites } from "../detail/index.js";
import { offerFor } from "../rules/index.js";
import type { BoardStore, Rpc } from "../shared/index.js";
import type { Loaded } from "./types.js";

type Board = Pick<BoardStore, "act" | "markHuman" | "approve">;

// A briefed task: the decision card's «Ответить» with the brief's option (ADR 0069), read fresh, and read once more
// right before it runs: a task that moved on since gets nothing (ADR 0091). The Focus card answers alike.
export const loadBrief = async (
	rpc: Rpc,
	board: Board,
	layout: BoardLayout | null,
	row: BoardRow,
): Promise<Loaded | null> => {
	const reads = focusReads(rpc);
	const [detail, questions] = await Promise.all([
		reads.task(row.key),
		reads.questions(row.key),
	]);
	const decision = decisionOf(detail, layout, questions);
	const accept = briefAcceptOf(detail, decision);

	if (!decision || !accept) {
		return null;
	}

	const writes = focusWrites(rpc, board, detail, offerFor(detail));

	return {
		row: accept,
		answer: (index) =>
			answerBrief(reads, writes, { detail, decision }, { index, text: "" }),
	};
};
