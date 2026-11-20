import { FollowUpState } from "../hermes/types.js";
import type { HermesCardView } from "../hermes/view.js";
import { firstSentence } from "./hermes-card.js";
import { plainCleaned } from "./plain-clean.js";

export const HERMES_ASKS = "Hermes спрашивает";
export const HERMES_FALLBACK = "Что ответить Hermes?";

type LineCard = Pick<
	HermesCardView,
	"decisions" | "recommendation" | "followUp"
>;

// The one line a mirrored Hermes card shows on the board in Needs you (ADR 0071): Hermes' question back with
// the start of its reply, else the card's main question (its first decision's), else the first sentence of
// the recommendation. A question that fails the plain check shows cleaned of code. The board clips it to one line.
export const hermesLine = (card: LineCard): string => {
	if (card.followUp.state === FollowUpState.Asks) {
		const reply = (card.followUp.reply ?? "").replace(/\s+/g, " ").trim();

		return reply === "" ? HERMES_ASKS : `${HERMES_ASKS}: ${reply}`;
	}

	const question = card.decisions[0]?.question.trim() ?? "";

	if (question !== "") {
		return plainCleaned(question).text;
	}

	const recommendation = firstSentence(card.recommendation);

	return recommendation === "" ? HERMES_FALLBACK : recommendation;
};
