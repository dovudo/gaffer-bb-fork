// The words of «Принять все рекомендации» around a run: its button, the progress line while it applies and the
// summary once it ends.
import { plural } from "../notify/plural.js";
import { type AcceptResult, AcceptState } from "./accept-all-run.js";

export type AcceptCounts = { applied: number; failed: number; skipped: number };

// With nothing ticked the button says what to do instead of standing grey without a reason.
export const applyLabel = (count: number) =>
	count === 0
		? "Отметьте, что принять"
		: `Принять ${count} ${plural(count, "рекомендацию", "рекомендации", "рекомендаций")}`;

// `done` rows of `total` have ended; the one under way is the next.
export const progressLine = (done: number, total: number) =>
	`Применяю ${Math.min(done + 1, total)} из ${total}…`;

// The run's results, and `shown` rows of the panel when it started: every row not run was skipped.
export const acceptCounts = (
	results: readonly AcceptResult[],
	shown: number,
): AcceptCounts => {
	const applied = results.filter(
		(result) => result.state === AcceptState.Done,
	).length;
	const failed = results.filter(
		(result) => result.state === AcceptState.Refused,
	).length;

	return { applied, failed, skipped: Math.max(0, shown - results.length) };
};

export const summaryLine = ({ applied, failed, skipped }: AcceptCounts) =>
	`Применено ${applied}, не удалось ${failed}, пропущено ${skipped}`;
