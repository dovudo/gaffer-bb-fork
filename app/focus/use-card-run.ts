import { useRpc } from "@get-bb/plugin-sdk/app";
import type { rpcContract } from "../../src/board/index.js";
import type { BoardRow } from "../../src/board/ui.js";
import { runChoice, runInstruct } from "../../src/ui/index.js";
import { focusReads, focusWrites } from "../detail/index.js";
import { offerFor } from "../rules/index.js";
import type { Board, CardModel, Step } from "./types.js";

// The card's two writes, by the shared paths `bb gaffer-bb decide`/`steer` run too (ADR 0094): `choose` runs
// option `index` (with `text` for one that takes it), `instruct` hands the owner's text to the task's agent.
export const useCardRun = (row: BoardRow, model: CardModel, board: Board) => {
	const rpc = useRpc<typeof rpcContract>();
	const writes = () =>
		focusWrites(rpc, board, model.detail, offerFor(model.detail));

	const choose = (index: number, text = ""): Step =>
		runChoice({ reads: focusReads(rpc), writes: writes() }, row, model, {
			index,
			text,
		});

	const instruct = (text: string): Step =>
		runInstruct(writes(), row, model, text);

	return { choose, instruct };
};
