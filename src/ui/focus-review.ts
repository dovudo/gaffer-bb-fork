// The question and the two answers of a Review task on the Focus card (ADR 0082, 0093): «Принять» is recommended
// only when every mark of the check before Review passed; «Вернуть» goes with the owner's instruction.
import { ReviewMark, type ReviewView } from "../board/ui.js";
import type { FocusAsk } from "./focus-choices.js";
import { markCells, recommendation } from "./review-line.js";

export const ACCEPT_LABEL = "Принять";
export const BACK_LABEL = "Вернуть с указанием";

export const reviewAsk = (review: ReviewView): FocusAsk => {
	const { marks } = review;
	const clean =
		marks !== null &&
		markCells(marks).every((item) => item.mark !== ReviewMark.Failed);

	return {
		question: review.plan ? "Принять план?" : "Принять результат?",
		choices: [
			{
				label: ACCEPT_LABEL,
				outcome: "Результат принят, задача идёт дальше по процессу проекта.",
				confirm: false,
				open: false,
				text: false,
			},
			{
				label: BACK_LABEL,
				outcome: "Агент получает твоё указание и делает ещё один раунд.",
				confirm: false,
				open: false,
				text: true,
			},
		],
		recommended: clean ? 0 : null,
		why: marks ? recommendation(marks) : null,
	};
};
