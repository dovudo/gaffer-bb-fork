import { useRpc } from "@get-bb/plugin-sdk/app";
import { useEffect, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import { messageOf, useLatestRef } from "../shared/index.js";
import { loadCard } from "./load-card.js";
import type { Board, CardModel } from "./types.js";

type CardState = { model: CardModel | null; error: string | null };

// What changes the card: a new version, stage, brief or question of the task.
const stampOf = (row: BoardRow) =>
	[
		row.key,
		row.version,
		row.stage,
		row.briefQuestion ?? "",
		row.openQuestions ?? 0,
	].join("|");

// The decision card's data for `row`, read again whenever the task changes; a failed read keeps what was shown.
export const useCard = (row: BoardRow, layout: BoardLayout, board: Board) => {
	const rpc = useRpc<typeof rpcContract>();
	const [state, setState] = useState<CardState>({ model: null, error: null });
	const latest = useLatestRef({ row, layout, board });
	const stamp = stampOf(row);

	// biome-ignore lint/correctness/useExhaustiveDependencies: read again when the task changes (stamp); the row, layout and board come from `latest`.
	useEffect(() => {
		let live = true;
		const { row: current, layout: shown, board: writes } = latest.current;

		loadCard(rpc, writes, shown, current).then(
			(model) => live && setState({ model, error: null }),
			(cause: unknown) =>
				live && setState((before) => ({ ...before, error: messageOf(cause) })),
		);

		return () => {
			live = false;
		};
	}, [rpc, latest, stamp]);

	return state;
};
