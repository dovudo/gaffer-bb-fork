import type { BoardRow } from "../../src/board/ui.js";
import {
	acceptAsk,
	briefAsk,
	type FocusAsk,
	readyBrief,
	reviewAsk,
} from "../../src/ui/index.js";
import type { CardModel } from "./types.js";

// Where the card's question and options come from, in this order: a Review task's two answers (ADR 0082), a
// recommending row of «Принять все рекомендации» (ADR 0074), else the decision card's brief. runChoice follows it.
export enum AskSource {
	Review = "review",
	Accept = "accept",
	Brief = "brief",
}

export const askSourceOf = (
	row: BoardRow,
	model: CardModel,
): AskSource | null => {
	if (row.review) {
		return AskSource.Review;
	}

	if (model.accept) {
		return AskSource.Accept;
	}

	return model.decision ? AskSource.Brief : null;
};

export const askOf = (row: BoardRow, model: CardModel): FocusAsk | null => {
	const source = askSourceOf(row, model);

	if (source === AskSource.Review && row.review) {
		return reviewAsk(row.review);
	}

	if (source === AskSource.Accept && model.accept) {
		return acceptAsk(
			model.accept.row,
			readyBrief(model.detail.brief)?.why ?? null,
		);
	}

	return model.decision ? briefAsk(model.decision, model.detail.actions) : null;
};
