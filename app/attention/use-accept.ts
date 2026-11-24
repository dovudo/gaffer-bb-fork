import { useRpc } from "@get-bb/plugin-sdk/app";
import { useEffect, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import {
	type AcceptCounts,
	type AcceptResult,
	recommends,
} from "../../src/ui/index.js";
import { type BoardStore, messageOf } from "../shared/index.js";
import {
	type BulkPick,
	type Choice,
	firstChoices,
	settle,
	shownOf,
} from "./bulk.js";
import { runBulk } from "./bulk-run.js";
import { type Loaded, loadAccept } from "./load.js";

type Progress = { done: number; total: number };

/** The panel's rows, read fresh when it opens; each row's tick and option; each row's result once run; the
 * progress of a run and its summary. An applied row leaves the list. */
export const useAccept = (
	rows: readonly BoardRow[],
	board: BoardStore,
	layout: BoardLayout | null,
) => {
	const rpc = useRpc<typeof rpcContract>();
	const [loaded, setLoaded] = useState<Loaded[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [choices, setChoices] = useState<Readonly<Record<string, Choice>>>({});
	const [results, setResults] = useState<
		Readonly<Record<string, AcceptResult>>
	>({});
	const [progress, setProgress] = useState<Progress | null>(null);
	const [summary, setSummary] = useState<AcceptCounts | null>(null);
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
					setChoices(firstChoices(shown));
				}
			})
			.catch((cause) => open && setError(messageOf(cause)));

		return () => {
			open = false;
		};
	}, []);

	const shown = shownOf(loaded ?? [], results);

	const run = async (picks: readonly BulkPick[], rowsShown: number) => {
		setBusy(true);
		setSummary(null);

		const counts = await runBulk(
			picks,
			rowsShown,
			(key, result) => {
				setResults((all) => ({ ...all, [key]: result }));
				setChoices((all) => settle(all, key, result));
			},
			(done, total) => setProgress(done < total ? { done, total } : null),
		);

		setSummary(counts);
		setBusy(false);
	};

	const choose = (key: string, next: Partial<Choice>) =>
		setChoices((all) => {
			const now = all[key];

			return now ? { ...all, [key]: { ...now, ...next } } : all;
		});

	return {
		loaded,
		shown,
		error,
		choices,
		results,
		progress,
		summary,
		busy,
		run,
		choose,
	};
};
