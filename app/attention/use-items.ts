import { useRpc } from "@get-bb/plugin-sdk/app";
import { useEffect, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import type { BoardStore } from "../shared/index.js";
import { loadAll } from "./load.js";
import type { AcceptItem } from "./types.js";

/** The dialog's tasks, read fresh and judged once when it opens; null while they are read. */
export const useItems = (
	rows: readonly BoardRow[],
	board: BoardStore,
	layout: BoardLayout | null,
) => {
	const rpc = useRpc<typeof rpcContract>();
	const [items, setItems] = useState<AcceptItem[] | null>(null);

	// biome-ignore lint/correctness/useExhaustiveDependencies: read once when the dialog opens
	useEffect(() => {
		let open = true;

		void loadAll(rpc, board, layout, rows).then((all) => {
			if (open) {
				setItems(all);
			}
		});

		return () => {
			open = false;
		};
	}, []);

	return items;
};
