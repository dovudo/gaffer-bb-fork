// The kind tag of a row in the Focus decision queue (ADR 0093): what the owner is asked to settle.
import { inReview } from "./needs-you.js";

export enum FocusTag {
	Error = "error",
	Hermes = "hermes",
	Question = "question",
	Review = "review",
	Stop = "stop",
}

export const FOCUS_TAG: Readonly<Record<FocusTag, string>> = {
	[FocusTag.Error]: "Ошибка",
	[FocusTag.Hermes]: "Hermes",
	[FocusTag.Question]: "Вопрос",
	[FocusTag.Review]: "Результат",
	[FocusTag.Stop]: "Остановка",
};

type TagRow = {
	attention: boolean;
	effectError?: unknown;
	proposal?: unknown;
	review?: unknown;
	openQuestions?: number | undefined;
	hermes?: unknown;
};

// A failed effect first, then a Hermes card, a finished result, an open owner question, else a stop.
export const focusTagOf = (row: TagRow): FocusTag => {
	if (row.effectError) {
		return FocusTag.Error;
	}

	if (row.hermes) {
		return FocusTag.Hermes;
	}

	if (inReview(row)) {
		return FocusTag.Review;
	}

	return (row.openQuestions ?? 0) > 0 ? FocusTag.Question : FocusTag.Stop;
};
