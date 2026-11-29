import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import {
	AcceptLook,
	emptyAcceptRow,
	guardOf,
	LOOK_REASON,
	recommends,
} from "../../src/ui/index.js";
import type { BoardStore, Rpc } from "../shared/index.js";
import { loadBrief } from "./load-brief.js";
import { loadHermes } from "./load-hermes.js";
import type { AcceptItem, Loaded } from "./types.js";

type Board = Pick<BoardStore, "act" | "markHuman" | "approve">;

// A task the dialog never runs: its reason stands for the answer too.
const heldItem = (
	row: BoardRow,
	hold: AcceptLook.None | AcceptLook.Unread,
): AcceptItem => ({
	row: emptyAcceptRow(row),
	hold,
	answer: async () => LOOK_REASON[hold],
});

const judged = (loaded: Loaded): AcceptItem => ({
	...loaded,
	hold: guardOf(loaded.row),
});

export const loadAccept = (
	rpc: Rpc,
	board: Board,
	layout: BoardLayout | null,
	row: BoardRow,
) => (row.hermes ? loadHermes(rpc, row) : loadBrief(rpc, board, layout, row));

// Every waiting task whose row recommends an answer, read fresh and judged by the guard: one that has no
// recommendation now, or could not be read, is listed with its reason, never dropped.
export const loadAll = (
	rpc: Rpc,
	board: Board,
	layout: BoardLayout | null,
	rows: readonly BoardRow[],
): Promise<AcceptItem[]> =>
	Promise.all(
		rows.filter(recommends).map((row) =>
			loadAccept(rpc, board, layout, row).then(
				(loaded) => (loaded ? judged(loaded) : heldItem(row, AcceptLook.None)),
				() => heldItem(row, AcceptLook.Unread),
			),
		),
	);
