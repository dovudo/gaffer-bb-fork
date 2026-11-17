import type { OpenQuestion } from "../store/index.js";

export type QuestionCounts = { open: number; blocking: number };

const CLOSED: readonly string[] = ["done", "canceled"];

// Unanswered questions per task for the board rows (ADR 0057). A task in a closed stage shows none: its
// leftover questions no longer wait for anyone.
export const questionCounts = (
	open: readonly OpenQuestion[],
): Map<string, QuestionCounts> => {
	const counts = new Map<string, QuestionCounts>();

	for (const item of open) {
		const now = counts.get(item.taskId) ?? { open: 0, blocking: 0 };

		counts.set(item.taskId, {
			open: now.open + 1,
			blocking: now.blocking + (item.blocking ? 1 : 0),
		});
	}

	return counts;
};

// The row's two fields: how many questions wait, and whether the card needs the person: its own stage says so
// (the pin's roles) or a blocking question of the task is open.
export const questionFields = (
	counts: QuestionCounts | undefined,
	stageId: string,
	attention: boolean,
) => {
	const closed = CLOSED.includes(stageId);
	const open = closed ? 0 : (counts?.open ?? 0);

	return {
		openQuestions: open,
		attention: attention || (!closed && (counts?.blocking ?? 0) > 0),
	};
};

export type FirstQuestion = { text: string; blocking: boolean };

const MAX_TEXT = 300;

// Per task the open question its card names (ADR 0067): a blocking one before the others, then the oldest. The
// text is cut: the card shows one line.
export const firstQuestions = (
	open: readonly OpenQuestion[],
): Map<string, FirstQuestion> => {
	const first = new Map<string, FirstQuestion>();

	for (const item of open) {
		const now = first.get(item.taskId);

		if (!now || (item.blocking && !now.blocking)) {
			first.set(item.taskId, {
				text: item.question.slice(0, MAX_TEXT),
				blocking: item.blocking,
			});
		}
	}

	return first;
};
