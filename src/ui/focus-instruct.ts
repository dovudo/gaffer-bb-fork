import { runSubmission } from "./decision-run.js";
import { submission } from "./decision-submit.js";
import { type AskRow, AskSource, askSourceOf } from "./focus-ask.js";
import { replyHermes } from "./focus-hermes-run.js";
import type { CardModel, FocusWrites } from "./focus-model.js";

// «Дать указание»: a Review task goes back with the words, a Hermes task gets them as its reply, the decision
// card's answer box takes them when it has one, else they are a comment that reaches the live agent thread.
export const runInstruct = async (
	writes: FocusWrites,
	row: AskRow,
	model: CardModel,
	text: string,
): Promise<string | null> => {
	const source = askSourceOf(row, model);

	if (source === AskSource.Review && row.review) {
		return writes.effect(row.review.back, text);
	}

	if (source === AskSource.Hermes) {
		return replyHermes(writes, text);
	}

	const sent = model.decision ? submission(model.decision, null, text) : null;

	return sent
		? (await runSubmission(writes, sent)).refused
		: writes.comment(text);
};
