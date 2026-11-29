import { useState } from "react";
import type { AcceptCounts, AcceptResult } from "../../src/ui/index.js";
import { runBulk } from "./bulk-run.js";
import type { BulkPick } from "./types.js";

type Progress = { done: number; total: number };

/** A run of the dialog: each task's result as it ends, the progress, and the summary once it is over. */
export const useRun = () => {
	const [results, setResults] = useState<
		Readonly<Record<string, AcceptResult>>
	>({});
	const [progress, setProgress] = useState<Progress | null>(null);
	const [summary, setSummary] = useState<AcceptCounts | null>(null);
	const [busy, setBusy] = useState(false);

	const run = async (picks: readonly BulkPick[], shown: number) => {
		setBusy(true);
		setSummary(null);
		setSummary(
			await runBulk(
				picks,
				shown,
				(key, result) => setResults((all) => ({ ...all, [key]: result })),
				(done, total) => setProgress(done < total ? { done, total } : null),
			),
		);
		setBusy(false);
	};

	return { results, progress, summary, busy, run };
};
