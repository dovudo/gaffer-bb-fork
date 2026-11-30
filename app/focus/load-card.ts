import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import { type CardModel, loadCardModel } from "../../src/ui/index.js";
import { focusReads } from "../detail/index.js";
import type { Rpc } from "../shared/index.js";

// The decision card's data over RPC, assembled as `bb gaffer-bb queue` assembles it (loadCardModel, ADR 0094).
export const loadCard = (
	rpc: Rpc,
	layout: BoardLayout,
	row: BoardRow,
): Promise<CardModel> => loadCardModel(focusReads(rpc), layout, row);
