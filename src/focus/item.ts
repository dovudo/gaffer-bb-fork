import type { BoardRow } from "../board/ui.js";
import { type FocusAsk, type FocusFacts, waitedRu } from "../ui/index.js";
import { waitId } from "./fingerprint.js";
import type { FocusSource, QueueItem, QueueSection } from "./types.js";

// A decision whose card offers nothing to pick (it could not be read, or asks nothing): it is still listed.
export const NO_QUESTION = "Задача ждёт твоего решения: открой её.";

// One wait as the contract shows it: the card's facts, its question and its options numbered from 1.
export const itemOf = (
	source: FocusSource,
	row: BoardRow,
	section: QueueSection,
	asked: { ask: FocusAsk | null; facts: FocusFacts | null },
): QueueItem => {
	const { ask, facts } = asked;
	const since = row.waitingSince ?? null;

	return {
		id: waitId(row.key, section, ask),
		key: row.key,
		title: row.title,
		project: source.projectName(row.tracker) ?? row.tracker,
		section,
		waitingSince: since,
		waited: since === null ? "" : waitedRu(since, source.now()),
		goal: facts?.goal ?? null,
		done: facts?.done ?? [],
		now: facts?.now ?? null,
		question: ask?.question ?? NO_QUESTION,
		why: ask?.why ?? null,
		recommended: ask?.recommended ?? null,
		choices: (ask?.choices ?? []).map((choice, index) => ({
			n: index + 1,
			label: choice.label,
			outcome: choice.outcome,
			confirm: choice.confirm,
			open: choice.open,
			text: choice.text,
		})),
	};
};
