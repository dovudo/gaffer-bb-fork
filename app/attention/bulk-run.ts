import {
	type AcceptCounts,
	type AcceptResult,
	AcceptState,
	acceptCounts,
	applyInOrder,
} from "../../src/ui/index.js";
import type { BulkPick } from "./types.js";

// Applies `picks` one after another out of `shown` rows in the list: each result and the progress are reported as
// they come; the counts are the summary of the run.
export const runBulk = async (
	picks: readonly BulkPick[],
	shown: number,
	report: (key: string, result: AcceptResult) => void,
	progress: (done: number, total: number) => void,
): Promise<AcceptCounts> => {
	const ended: AcceptResult[] = [];

	progress(0, picks.length);
	await applyInOrder(
		picks,
		(pick) => pick.loaded.answer(pick.index),
		(pick, result) => {
			report(pick.loaded.row.key, result);

			if (result.state !== AcceptState.Running) {
				ended.push(result);
				progress(ended.length, picks.length);
			}
		},
	);

	return acceptCounts(ended, shown);
};
