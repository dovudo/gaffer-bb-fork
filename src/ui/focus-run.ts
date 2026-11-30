// What the Focus card's option and «Дать указание» do (ADR 0093, 0094), by the path each ask came from
// (askSourceOf): the page and `bb gaffer-bb decide`/`steer` run them alike over their own FocusWrites.

import { runSubmission } from "./decision-run.js";
import { submission } from "./decision-submit.js";
import { answerBrief, OPTION_GONE } from "./focus-answer.js";
import { type AskRow, AskSource, askSourceOf } from "./focus-ask.js";
import { NEEDS_TEXT, runHermes } from "./focus-hermes-run.js";
import type { CardModel, FocusReads, FocusWrites } from "./focus-model.js";

export type FocusPorts = {
	reads: Pick<FocusReads, "task">;
	writes: FocusWrites;
};

// Runs option `index` (with `text` for one that takes it): null when it went through, else the refusal.
export const runChoice = async (
	ports: FocusPorts,
	row: AskRow,
	model: CardModel,
	pick: { index: number; text: string },
): Promise<string | null> => {
	const { writes } = ports;
	const source = askSourceOf(row, model);
	const text = pick.text.trim();

	if (source === AskSource.Review && row.review) {
		const effect = [row.review.accept, row.review.back][pick.index];

		return effect
			? writes.effect(effect, text === "" ? undefined : text)
			: OPTION_GONE;
	}

	if (source === AskSource.Hermes && model.hermes) {
		return runHermes(writes, row, model.hermes, pick);
	}

	if (source === AskSource.Accept && model.decision) {
		return answerBrief(
			ports.reads,
			writes,
			{ detail: model.detail, decision: model.decision },
			pick,
		);
	}

	const option = model.decision?.options[pick.index];

	if (!model.decision || !option) {
		return OPTION_GONE;
	}

	const sent = submission(model.decision, option.id, text);

	return sent ? (await runSubmission(writes, sent)).refused : NEEDS_TEXT;
};
