// The Focus card's question of a mirrored Hermes task (ADR 0094): Hermes' own decision, else what its panel card
// asks in that mode, said after «Сообщение не дошло до Hermes» when its last message failed.
import { FollowUpState } from "../hermes/types.js";
import type { HermesCardView } from "../hermes/view.js";
import { hermesAcceptRow } from "./accept-all.js";
import type { FocusAsk } from "./focus-choices.js";
import { type HermesTask, hermesEntries } from "./focus-hermes.js";
import { firstSentence, hermesOwner } from "./hermes-card.js";
import { HERMES_QUESTION } from "./hermes-menu-items.js";
import { type HermesMode, hermesMode, hermesTitle } from "./hermes-mode.js";

const questionOf = (view: HermesCardView, mode: HermesMode) => {
	const asked = HERMES_QUESTION[mode] ?? hermesOwner(view).question;

	return view.followUp.state === FollowUpState.Failed
		? `${hermesTitle(view)}. ${asked}`
		: asked;
};

export const hermesAsk = (
	task: HermesTask,
	view: HermesCardView,
): FocusAsk | null => {
	const entries = hermesEntries(task, view);
	const accept = hermesAcceptRow(task, view);
	const first = entries[0]?.pick;

	return entries.length === 0
		? null
		: {
				question: accept ? accept.question : questionOf(view, hermesMode(view)),
				choices: entries.map((entry) => entry.choice),
				recommended: accept
					? accept.recommended
					: first && "send" in first
						? 0
						: null,
				why: firstSentence(view.recommendation) || null,
			};
};
