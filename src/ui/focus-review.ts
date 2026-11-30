// The question and the two answers of a Review task on the Focus card (ADR 0082, 0093): «Принять» is recommended
// only when every mark of the check before Review passed, and takes a second press when it merges or closes the
// task (ADR 0094); «Вернуть» goes with the owner's instruction.
import { ReviewMark, type ReviewView, Tone } from "../board/ui.js";
import { harmOfAction } from "./accept-harm.js";
import { AcceptLook } from "./accept-look.js";
import type { FocusAsk } from "./focus-choices.js";
import { markCells, recommendation } from "./review-line.js";

export const ACCEPT_LABEL = "Принять";
export const BACK_LABEL = "Вернуть с указанием";

// What «Принять» does when its stage action merges or closes the task: it takes a second press (`decide --confirm`).
const ACCEPT_OUTCOME: Partial<Record<AcceptLook, string>> = {
	[AcceptLook.Merge]: "Ветка задачи вливается в основную; это не отменить.",
	[AcceptLook.Close]: "Задача закрывается как сделанная.",
};
const ACCEPTED = "Результат принят, задача идёт дальше по процессу проекта.";

export const reviewAsk = (review: ReviewView): FocusAsk => {
	const { marks } = review;
	const harm = harmOfAction({ effect: review.accept, tone: Tone.Secondary });
	const clean =
		marks !== null &&
		markCells(marks).every((item) => item.mark !== ReviewMark.Failed);

	return {
		question: review.plan ? "Принять план?" : "Принять результат?",
		choices: [
			{
				label: ACCEPT_LABEL,
				outcome: (harm && ACCEPT_OUTCOME[harm]) ?? ACCEPTED,
				confirm: harm !== null,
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
