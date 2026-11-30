// What `decide` refuses before anything runs (ADR 0094). Enforced in the plugin server, so no client of the queue
// can run an option the Focus card would not run with one press.
import { type DecidePick, Refusal, type Refused } from "./refusal.js";
import type { QueueChoice, QueueItem } from "./types.js";

export type Guarded =
	| { ok: true; choice: QueueChoice }
	| ({ ok: false } & Refused);

const no = (refusal: Refusal, message: string): Guarded => ({
	ok: false,
	refusal,
	message,
});

export const guardOf = (item: QueueItem, pick: DecidePick): Guarded => {
	const choice = item.choices[pick.n - 1];
	const named = choice ? `«${choice.label}»` : "";

	if (pick.id !== null && pick.id !== item.id) {
		return no(
			Refusal.Changed,
			`what ${item.key} asks changed since that queue was read; nothing ran — read the queue again`,
		);
	}

	if (!choice) {
		return no(
			Refusal.NoChoice,
			`${item.key} has no choice ${pick.n} (it offers ${item.choices.length})`,
		);
	}

	if (choice.open) {
		return no(
			Refusal.Panel,
			`${named} runs only from the task panel: open ${item.key} in Gaffer`,
		);
	}

	if (choice.text && pick.text === null) {
		return no(
			Refusal.NeedsText,
			`${named} goes with an instruction: pass --text`,
		);
	}

	if (!choice.text && pick.text !== null) {
		return no(
			Refusal.NoText,
			`${named} takes no text: run it without --text, or send words with steer`,
		);
	}

	return choice.confirm && !pick.confirm
		? no(
				Refusal.Confirm,
				`${named} cannot be taken back: ${choice.outcome} Pass --confirm to run it.`,
			)
		: { ok: true, choice };
};
