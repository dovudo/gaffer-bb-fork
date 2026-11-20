import { useRpc } from "@get-bb/plugin-sdk/app";
import { useEffect, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import {
	type AcceptResult,
	applyInOrder,
	checkedByDefault,
	recommends,
} from "../../src/ui/index.js";
import { type BoardStore, messageOf } from "../shared/index.js";
import { type Loaded, loadAccept } from "./load.js";

/** The panel's rows, read fresh when it opens, which are checked, and each row's result once answered. */
export const useAccept = (
	rows: readonly BoardRow[],
	board: BoardStore,
	layout: BoardLayout | null,
) => {
	const rpc = useRpc<typeof rpcContract>();
	const [loaded, setLoaded] = useState<Loaded[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
	const [results, setResults] = useState<
		Readonly<Record<string, AcceptResult>>
	>({});
	const [busy, setBusy] = useState(false);

	// Read once per opening; the panel shows the cards as they were when it opened.
	// biome-ignore lint/correctness/useExhaustiveDependencies: loaded once when the panel opens
	useEffect(() => {
		let open = true;

		Promise.all(
			rows.filter(recommends).map((row) => loadAccept(rpc, board, layout, row)),
		)
			.then((all) => {
				const shown = all.filter((item): item is Loaded => item !== null);

				if (open) {
					setLoaded(shown);
					setChecked(
						new Set(
							shown
								.filter((item) => checkedByDefault(item.row))
								.map((item) => item.row.key),
						),
					);
				}
			})
			.catch((cause) => open && setError(messageOf(cause)));

		return () => {
			open = false;
		};
	}, []);

	const report = (item: { loaded: Loaded }, result: AcceptResult) =>
		setResults((all) => ({ ...all, [item.loaded.row.key]: result }));

	// Rows one after another, each with its option; a refusal never stops the rows after it.
	const run = async (picks: { loaded: Loaded; index: number }[]) => {
		setBusy(true);
		await applyInOrder(picks, (item) => item.loaded.answer(item.index), report);
		setBusy(false);
	};

	const toggle = (key: string) =>
		setChecked((now) => {
			const next = new Set(now);

			if (next.has(key)) {
				next.delete(key);
			} else {
				next.add(key);
			}

			return next;
		});

	return { loaded, error, checked, results, busy, run, toggle };
};
