// Where the Focus card's question and options come from (ADR 0093, 0094), in this order: a Review task's two
// answers (ADR 0082), a mirrored Hermes card (ADR 0071), a recommending row of «Принять все рекомендации» (ADR
// 0074), else the decision card's brief. runChoice follows the same order.
import type { BoardRow } from "../board/ui.js";
import { readyBrief } from "./decision-owner.js";
import { acceptAsk, briefAsk, type FocusAsk } from "./focus-choices.js";
import { hermesAsk } from "./focus-hermes-ask.js";
import type { CardModel } from "./focus-model.js";
import { reviewAsk } from "./focus-review.js";

export enum AskSource {
	Review = "review",
	Hermes = "hermes",
	Accept = "accept",
	Brief = "brief",
}

export type AskRow = Pick<BoardRow, "key" | "title" | "review">;

export const askSourceOf = (
	row: AskRow,
	model: CardModel,
): AskSource | null => {
	if (row.review) {
		return AskSource.Review;
	}

	if (model.hermes) {
		return AskSource.Hermes;
	}

	if (model.accept) {
		return AskSource.Accept;
	}

	return model.decision ? AskSource.Brief : null;
};

export const askOf = (row: AskRow, model: CardModel): FocusAsk | null => {
	const source = askSourceOf(row, model);

	if (source === AskSource.Review && row.review) {
		return reviewAsk(row.review);
	}

	if (source === AskSource.Hermes && model.hermes) {
		return hermesAsk(row, model.hermes);
	}

	if (source === AskSource.Accept && model.accept) {
		const why = readyBrief(model.detail.brief)?.why ?? null;

		return acceptAsk(model.accept, why);
	}

	return model.decision ? briefAsk(model.decision, model.detail.actions) : null;
};
