import type { BoardRow } from "../../src/board/ui.js";
import { answerHermes, hermesAcceptRow } from "../../src/ui/index.js";
import type { Rpc } from "../shared/index.js";
import type { Loaded } from "./types.js";

// A mirrored Hermes card that asks to choose: «Ответить» of its card with the option picked.
export const loadHermes = async (
	rpc: Rpc,
	row: BoardRow,
): Promise<Loaded | null> => {
	const view = await rpc.call("hermesGet", { key: row.key });
	const accept = view && hermesAcceptRow(row, view);
	const port = {
		hermesAnswer: (choices: Record<string, number>, text: string | null) =>
			rpc.call("hermesAnswer", { key: row.key, choices, text }),
	};

	return view && accept
		? { row: accept, answer: (index) => answerHermes(port, view, index) }
		: null;
};
