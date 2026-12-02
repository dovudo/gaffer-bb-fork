import { OPTION_GONE, runChoice } from "../ui/index.js";
import type { WaitEntry } from "./entry.js";
import { findWait } from "./find.js";
import { guardOf } from "./guard.js";
import { type DecidePick, Refusal, type Refused } from "./refusal.js";
import type { FocusSource, QueueChoice, QueueItem } from "./types.js";

export type Decided =
	| { ok: true; item: QueueItem; choice: QueueChoice }
	| ({ ok: false } & Refused);

// The writes of the task the wait is about: its detail's version and actions, as the card writes them.
export const writesOf = (source: FocusSource, entry: WaitEntry) =>
	source.writes(
		entry.model
			? { ...entry.model.detail.task, actions: entry.model.detail.actions }
			: entry.row,
	);

const run = (source: FocusSource, entry: WaitEntry, pick: DecidePick) => {
	const writes = writesOf(source, entry);
	const text = pick.text ?? "";

	if (!entry.model) {
		return entry.row.proposal ? writes.start() : Promise.resolve(OPTION_GONE);
	}

	return runChoice({ reads: source.reads, writes }, entry.row, entry.model, {
		index: pick.n - 1,
		text,
	});
};

// Runs choice `n` of the task's current wait exactly as the Focus card's button does, once every guard passed.
export const decideTask = async (
	source: FocusSource,
	task: { key: string; projectId: string },
	pick: DecidePick,
): Promise<Decided> => {
	const { entry } = await findWait(source, task);

	if (!entry) {
		return {
			ok: false,
			refusal: Refusal.NotWaiting,
			message: `${task.key} does not wait for you now; nothing ran`,
		};
	}

	const guarded = guardOf(entry.item, pick);

	if (!guarded.ok) {
		return guarded;
	}

	const said = await run(source, entry, pick);

	return said === null
		? { ok: true, item: entry.item, choice: guarded.choice }
		: { ok: false, refusal: Refusal.Refused, message: said };
};
