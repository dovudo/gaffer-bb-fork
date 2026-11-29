import type { BoardRow } from "../../src/board/ui.js";
import {
	defaultPicks,
	hermesAcceptRow,
	pickAnswer,
} from "../../src/ui/index.js";
import type { Rpc } from "../shared/index.js";
import type { Loaded } from "./types.js";

// A mirrored Hermes card that asks to choose: «Ответить» of its card with the option picked.
export const loadHermes = async (
	rpc: Rpc,
	row: BoardRow,
): Promise<Loaded | null> => {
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
