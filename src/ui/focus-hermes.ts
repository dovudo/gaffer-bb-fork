// A mirrored Hermes task on the Focus card (ADR 0071, 0094): it is answered through its Hermes card, never the stop
// brief (the board shows such a task no stage actions). Hermes' decision, else its proposed message, else the
// owner's own reply; then the card's "⋯" (re-check, put off, close): the task panel's own choices.
import type { HermesCardView } from "../hermes/view.js";
import { hermesAcceptRow } from "./accept-all.js";
import { acceptAsk } from "./focus-choices.js";
import {
	HERMES_ACTS,
	HERMES_REPLY,
	HERMES_SEND,
	type HermesEntry,
} from "./focus-hermes-pick.js";
import { HermesMode, hermesMode } from "./hermes-mode.js";

export type HermesTask = { key: string; title: string };

// The card's choices in order with what each runs; none while Hermes works or the card is closed.
export const hermesEntries = (
	task: HermesTask,
	view: HermesCardView,
): HermesEntry[] => {
	const mode = hermesMode(view);
	const accept = hermesAcceptRow(task, view);
	const sends = mode === HermesMode.Choose && view.nextMessage.trim() !== "";

	if (mode === HermesMode.Wait || mode === HermesMode.Closed) {
		return [];
	}

	const own = accept
		? acceptAsk(accept, null).choices.map(
				(choice, index): HermesEntry => ({ pick: { decision: index }, choice }),
			)
		: [sends ? HERMES_SEND : HERMES_REPLY];

	return [...own, ...HERMES_ACTS];
};
