// The owner's question queue as the UI reads it (ADR 0057).

export type QuestionItem = {
	id: number;
	question: string;
	blocking: boolean;
	answer: string | null;
	// Milliseconds since the epoch.
	askedAt: number;
	answeredAt: number | null;
	source: string;
};

// "Questions: N": how many questions wait over the shown rows.
export const questionCount = (
	rows: readonly { openQuestions?: number | undefined }[],
) => rows.reduce((total, row) => total + (row.openQuestions ?? 0), 0);

// Whether the card has a question that waits for the owner.
export const hasOpenQuestions = (row: { openQuestions?: number | undefined }) =>
	(row.openQuestions ?? 0) > 0;

// Open questions first, oldest on top (the one waiting longest); answered ones after, the newest answer first,
// for the collapsed list.
export const splitQuestions = <Item extends QuestionItem>(
	items: readonly Item[],
) => ({
	open: items.filter((item) => item.answer === null).sort(byAsked),
	answered: items
		.filter((item) => item.answer !== null)
		.sort((a, b) => (b.answeredAt ?? 0) - (a.answeredAt ?? 0)),
});

const byAsked = (a: QuestionItem, b: QuestionItem) =>
	a.askedAt - b.askedAt || a.id - b.id;

export const askedBy = (item: Pick<QuestionItem, "source">) =>
	item.source === "evaluator"
		? "Evaluator"
		: item.source === "gaffer"
			? "Gaffer"
			: "Agent";

// The heading's count of the section: "Questions (2)", nothing in parentheses when none wait.
export const questionsTitle = (items: readonly QuestionItem[]) => {
	const open = items.filter((item) => item.answer === null).length;

	return open === 0 ? "Questions" : `Questions (${open})`;
};

// Send is allowed for a non-blank answer that is not being sent.
export const canSendAnswer = (text: string, busy: boolean) =>
	!busy && text.trim() !== "";

// What the panel tells the person after Send: where the answer went.
export const deliveryNote = (
	delivery: "live" | "resumed" | "next_round",
	note: string | null,
) => {
	const base =
		delivery === "live"
			? "Sent to the agent's thread."
			: delivery === "resumed"
				? "Sent; the task goes on."
				: "Saved; the agent reads it at the start of its next round.";

	return note ? `${base} ${note}` : base;
};
